/**
 * VENTURE RECURRING MEETING SCHEDULES — service.
 *
 * P1 (planning): a schedule is saved as a `draft`, and `previewSchedule` shows
 * what it WOULD produce without writing anything.
 *
 * P2 (live): `activate` turns a draft live and creates its sessions up to the
 * horizon (./materialize.js); a daily sweep keeps them ahead. Pause cancels the
 * meetings to come and resume brings them back; ending a schedule, or replacing
 * it with a new version, cancels its meetings past the change. Sessions are
 * never deleted: a cancelled meeting stays as history.
 */

import {
  closeScheduleRow,
  insertScheduleRow,
  selectScheduleById,
  selectScheduleExceptions,
  selectSchedulesByVenture,
  setScheduleStatusRow,
} from "@/models/ventureSessionSchedulesStore";
import { resolveVentureInternalId } from "@/models/ventureIdentityStore";
import { ensureVentureSchema } from "../schema";
import { addDays, buildOccurrences, dateOnly } from "./occurrences";
import { cancelUpcomingSessions, materializeSchedule } from "./materialize";
import { validateScheduleInput } from "./validate";

const today = () => new Date().toISOString().slice(0, 10);

const shape = (row) =>
  row
    ? {
        id: row.id,
        ventureId: row.venture_id,
        title: row.title,
        description: row.description,
        sessionType: row.session_type,
        timezone: row.timezone,
        frequency: row.frequency,
        intervalCount: row.interval_count,
        slots: Array.isArray(row.slots) ? row.slots : [],
        validFrom: dateOnly(row.valid_from),
        validUntil: row.valid_until ? dateOnly(row.valid_until) : null,
        maxOccurrences: row.max_occurrences,
        status: row.status,
        staffCid: row.staff_cid,
        staffName: row.staff_name,
        milestoneRef: row.milestone_ref,
        version: row.version,
        supersedesId: row.supersedes_id,
        createdBy: row.created_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }
    : null;

/** The form shape the validator consumes, from a stored row. */
const toInput = (schedule) => ({
  title: schedule.title,
  description: schedule.description,
  session_type: schedule.sessionType,
  timezone: schedule.timezone,
  frequency: schedule.frequency,
  interval_count: schedule.intervalCount,
  slots: schedule.slots,
  valid_from: schedule.validFrom,
  valid_until: schedule.validUntil,
  max_occurrences: schedule.maxOccurrences,
  milestone_ref: schedule.milestoneRef,
  staff_cid: schedule.staffCid,
  staff_name: schedule.staffName,
});

/**
 * What the rule would produce, between two dates. WRITES NOTHING.
 */
export function previewSchedule(input = {}, { from = null, to = null, limit = 12, exceptions = [] } = {}) {
  const { errors, schedule } = validateScheduleInput(input);
  if (errors.length > 0) return { errors };

  // A preview needs a horizon. 90 days is far enough to see a monthly pattern
  // three times, and short enough to read.
  const windowFrom = from || (schedule.valid_from > today() ? schedule.valid_from : today());
  const windowTo = to || addDays(windowFrom, 90);

  return {
    errors: [],
    schedule,
    window: { from: windowFrom, to: windowTo },
    occurrences: buildOccurrences(schedule, { from: windowFrom, to: windowTo, limit, exceptions }),
  };
}

/** Whether the row belongs to the venture the caller is acting on. */
async function ownsSchedule(ventureRef, scheduleId) {
  const result = await selectScheduleById(scheduleId).catch(() => ({ rows: [] }));
  const row = (result.rows || [])[0];
  if (!row) return { row: null, reason: "venture.schedule.error.notFound" };

  const resolved = await resolveVentureInternalId(ventureRef).catch(() => ventureRef);
  const matches = String(row.venture_id) === String(resolved) || String(row.venture_id) === String(ventureRef);
  return matches ? { row, reason: null } : { row: null, reason: "venture.schedule.error.notFound" };
}

/** Create a schedule. Always starts as `draft`: nothing is live until it is activated. */
export async function createSchedule({ ventureRef, input = {}, actorCid = null }) {
  await ensureVentureSchema();
  const { errors, schedule } = validateScheduleInput(input);
  if (errors.length > 0) return { errors };

  const ventureId = await resolveVentureInternalId(ventureRef);
  const result = await insertScheduleRow({ ventureId, schedule, status: "draft", actorCid });
  return { schedule: shape((result.rows || [])[0]) };
}

/**
 * Activate a draft, pause a live schedule, or resume a paused one.
 *   activate / resume → `active`, and its sessions are created up to the horizon
 *   pause             → `paused`, and its meetings still to come are cancelled
 * Ending is separate and irreversible.
 */
export async function setScheduleStatus({ ventureRef, scheduleId, action }) {
  await ensureVentureSchema();
  const { row, reason } = await ownsSchedule(ventureRef, scheduleId);
  if (!row) return { errors: [reason] };
  if (row.status === "ended") return { errors: ["venture.schedule.error.ended"] };

  const next = action === "pause" ? "paused" : action === "resume" || action === "activate" ? "active" : null;
  if (!next) return { errors: ["venture.schedule.error.action"] };
  // Activate is for a draft, resume for a paused schedule; pausing needs a live one.
  if (action === "activate" && row.status !== "draft") return { errors: ["venture.schedule.error.action"] };
  if (action === "resume" && row.status !== "paused") return { errors: ["venture.schedule.error.action"] };
  if (action === "pause" && row.status !== "active") return { errors: ["venture.schedule.error.action"] };

  const result = await setScheduleStatusRow(scheduleId, next);
  const updated = (result.rows || [])[0];
  let sessions = { created: 0, restored: 0, cancelled: 0 };
  if (next === "active") {
    sessions = { ...sessions, ...(await materializeSchedule(updated)) };
  } else {
    sessions.cancelled = await cancelUpcomingSessions(scheduleId);
  }
  return { schedule: shape(updated), sessions };
}

/**
 * End a schedule on a date. The rows stay: an ended schedule is history, and the
 * sessions it produced keep pointing at it.
 */
export async function endSchedule({ ventureRef, scheduleId, validUntil = null }) {
  await ensureVentureSchema();
  const { row, reason } = await ownsSchedule(ventureRef, scheduleId);
  if (!row) return { errors: [reason] };
  if (validUntil && validUntil < dateOnly(row.valid_from)) {
    return { errors: ["venture.schedule.error.validUntilBefore"] };
  }

  const lastDay = validUntil || today();
  const result = await closeScheduleRow(scheduleId, lastDay);
  // No meeting after the last day: from the day after it (or now, if later).
  const after = new Date(`${addDays(lastDay, 1)}T00:00:00Z`);
  const cancelled = await cancelUpcomingSessions(scheduleId, after > new Date() ? after : new Date());
  return { schedule: shape((result.rows || [])[0]), sessions: { cancelled } };
}

/**
 * Replace a schedule from a chosen date: the previous version is ENDED the day
 * before, and a new version is created pointing back at it.
 *
 * This is how "modify future occurrences" preserves history: the old rule keeps
 * its dates, its version and any sessions it produced.
 */
export async function createScheduleVersion({ ventureRef, scheduleId, input = {}, actorCid = null }) {
  await ensureVentureSchema();
  const { row, reason } = await ownsSchedule(ventureRef, scheduleId);
  if (!row) return { errors: [reason] };
  if (row.status === "ended") return { errors: ["venture.schedule.error.ended"] };

  const { errors, schedule } = validateScheduleInput(input);
  if (errors.length > 0) return { errors };

  const previousFrom = dateOnly(row.valid_from);
  if (schedule.valid_from <= previousFrom) {
    // The replacement must start after the version it replaces, otherwise the
    // two would claim the same days and history would double up.
    return { errors: ["venture.schedule.error.versionFrom"] };
  }

  await closeScheduleRow(scheduleId, addDays(schedule.valid_from, -1));
  // The old version's meetings from the new start on are the new version's to
  // make: they are cancelled here, and the new version creates its own once it
  // is activated.
  const from = new Date(`${schedule.valid_from}T00:00:00Z`);
  await cancelUpcomingSessions(scheduleId, from > new Date() ? from : new Date());
  const result = await insertScheduleRow({
    ventureId: row.venture_id,
    schedule,
    status: "draft",
    version: Number(row.version || 1) + 1,
    supersedesId: row.id,
    actorCid,
  });

  return { schedule: shape((result.rows || [])[0]) };
}

/**
 * Every schedule of a Venture with, for the live ones, the next few occurrences
 * and any exceptions already recorded.
 */
export async function listSchedules({ ventureRef, previewLimit = 3 } = {}) {
  await ensureVentureSchema();
  const result = await selectSchedulesByVenture(ventureRef);
  const rows = result.rows || [];

  const schedules = [];
  for (const row of rows) {
    const schedule = shape(row);
    const live = schedule.status !== "ended";
    let next = [];
    if (live) {
      const exceptions = (await selectScheduleExceptions(schedule.id).catch(() => ({ rows: [] }))).rows || [];
      next = buildOccurrences(toInput(schedule), {
        from: today(),
        to: addDays(today(), 90),
        limit: previewLimit,
        exceptions,
      });
    }
    schedules.push({ ...schedule, next });
  }

  return { schedules };
}
