/**
 * VENTURE RECURRING MEETING SCHEDULES — P2, the materialiser.
 *
 * A schedule is a RULE; a session is a MEETING. This file is the only place a
 * rule becomes meetings: for every occurrence of a LIVE (`active`) schedule
 * between now and the horizon, one `venture_sessions` row carrying the
 * occurrence's identity (`schedule_id`, `occurrence_key`, `schedule_version`).
 *
 * Idempotent by construction: the partial unique index on
 * (schedule_id, occurrence_key) means running this twice — the activation, then
 * the daily sweep, then a resume — never creates the same meeting twice.
 *
 * Those sessions are ordinary sessions afterwards: the dashboard calendar, the
 * venture's Sessions tab and the Google sync read them like any booked session.
 * They are venture-facing, because a recurring rhythm is the venture's rhythm.
 *
 * What it deliberately does NOT do: send a notice per occurrence (a weekly rule
 * would mail the team every day of the sweep), or run the double-booking check
 * of a hand-booked session (the rule was agreed on its Preview).
 */

import {
  cancelScheduleSessionsFrom,
  insertScheduleException,
  selectScheduleExceptions,
  selectSchedulesByStatus,
  selectSessionScheduleLink,
  upsertOccurrenceSession,
} from "@/models/ventureSessionSchedulesStore";
import { addDays, buildOccurrences, dateOnly, OCCURRENCE_LIMIT } from "./occurrences";

/** How far ahead a live schedule's sessions exist. The daily sweep moves it forward. */
export const HORIZON_DAYS = 60;

/** The rule, in the shape `buildOccurrences` reads, from a stored row. */
export function ruleFromRow(row) {
  return {
    title: row.title,
    timezone: row.timezone,
    frequency: row.frequency,
    interval_count: row.interval_count,
    slots: Array.isArray(row.slots) ? row.slots : [],
    valid_from: dateOnly(row.valid_from),
    valid_until: row.valid_until ? dateOnly(row.valid_until) : null,
    max_occurrences: row.max_occurrences,
  };
}

/**
 * Create the sessions of one schedule up to the horizon.
 * @returns {{ created: number, restored: number }}
 */
export async function materializeSchedule(row, { now = new Date() } = {}) {
  if (!row || row.status !== "active") return { created: 0, restored: 0 };

  const today = now.toISOString().slice(0, 10);
  const exceptions = (await selectScheduleExceptions(row.id).catch(() => ({ rows: [] }))).rows || [];
  const occurrences = buildOccurrences(ruleFromRow(row), {
    from: today,
    to: addDays(today, HORIZON_DAYS),
    limit: OCCURRENCE_LIMIT,
    exceptions,
  });

  let created = 0;
  let restored = 0;
  for (const occurrence of occurrences) {
    // Skipped or cancelled on purpose: no meeting. Moved: the meeting keeps its
    // identity and length, at the new time.
    if (occurrence.status === "skip" || occurrence.status === "cancel") continue;
    const start = occurrence.status === "move" && occurrence.movedTo ? new Date(occurrence.movedTo) : new Date(occurrence.startUtc);
    if (Number.isNaN(start.getTime()) || start <= now) continue;
    const end = new Date(start.getTime() + occurrence.minutes * 60000);

    const result = await upsertOccurrenceSession({
      ventureId: row.venture_id,
      title: row.title,
      description: row.description || null,
      sessionType: row.session_type || "coaching",
      coachName: row.staff_name || null,
      coachContactId: row.staff_cid || null,
      startTime: start.toISOString(),
      endTime: end.toISOString(),
      timezone: row.timezone || "UTC",
      createdBy: row.created_by || "system",
      milestoneRef: row.milestone_ref || null,
      scheduleId: row.id,
      occurrenceKey: occurrence.occurrenceKey,
      scheduleVersion: row.version || 1,
    });
    const written = (result.rows || [])[0];
    if (!written) continue;
    if (written.inserted) created += 1;
    else restored += 1;
  }
  return { created, restored };
}

/** Cancel the meetings a schedule still has to come, from `from` (a Date) on. */
export async function cancelUpcomingSessions(scheduleId, from = new Date()) {
  const result = await cancelScheduleSessionsFrom(scheduleId, from.toISOString());
  return (result.rows || []).length;
}

/**
 * The daily run: every live schedule gets its sessions up to the horizon.
 * One schedule failing is reported and does not stop the others.
 */
export async function sweepSchedules({ now = new Date() } = {}) {
  const rows = (await selectSchedulesByStatus("active")).rows || [];
  const report = { schedules: rows.length, created: 0, restored: 0, failed: [] };
  for (const row of rows) {
    try {
      const { created, restored } = await materializeSchedule(row, { now });
      report.created += created;
      report.restored += restored;
    } catch (error) {
      report.failed.push({ id: row.id, error: error.message });
    }
  }
  return report;
}

/**
 * A meeting of a schedule cancelled BY HAND becomes an exception of the rule, so
 * a later resume or sweep never brings it back.
 */
export async function recordManualCancellation(sessionId, actorCid = null) {
  const link = ((await selectSessionScheduleLink(sessionId).catch(() => ({ rows: [] }))).rows || [])[0];
  if (!link?.schedule_id || !link.occurrence_key) return false;
  await insertScheduleException({
    scheduleId: link.schedule_id,
    occurrenceKey: link.occurrence_key,
    kind: "cancel",
    actorCid,
  });
  return true;
}
