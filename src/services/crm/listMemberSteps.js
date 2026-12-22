/**
 * CRM list member steps service — decisions (no SQL, no HTTP).
 */
import { insertListTimelineEvent } from "@/models/crm/listTimeline";
import { getProjectListWithDetails } from "@/models/crm/projectLists";
import { deriveMemberSteps } from "@/models/crm/listStepDerivation";
import { getProjectListMemberById } from "@/models/crm/projectListMembers";
import {
  listMemberSteps,
  getMemberStepById,
  countMemberSteps,
  insertMemberStep,
  copyTemplateStepsForMemberRows,
  updateMemberStep,
  reorderMemberStepPositions,
} from "@/models/crm/listMemberSteps";

export const STEP_STATUSES = ["todo", "done", "no_answer", "declined"];
export const STEP_KINDS = ["contact", "meeting", "follow_up", "other"];

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function cleanDate(value) {
  const v = cleanText(value);
  return v || null;
}

function normalizeAttendees(value) {
  if (!Array.isArray(value)) return [];
  return value.map((v) => cleanText(typeof v === "string" ? v : v?.name || v?.email || "")).filter(Boolean);
}

async function timeline({ cid, eventType, description, actorCid, meta }) {
  if (!cid) return;
  await insertListTimelineEvent({
    cid,
    eventType,
    description,
    actorCid: actorCid ?? null,
    listId: meta?.listId,
    metadata: { context_module: "crm_lists", ...(meta || {}) },
  });
}

export async function copyTemplateStepsForMember({ listId, memberId }) {
  const existing = await countMemberSteps(memberId);
  if (existing > 0) return { ok: true, created: 0 };
  const list = await getProjectListWithDetails(listId);
  const templates = [...(list?.steps || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  await copyTemplateStepsForMemberRows(memberId, templates);
  return { ok: true, created: templates.length };
}

async function requireMemberWithList(memberId) {
  const member = await getProjectListMemberById(memberId);
  if (!member) return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  const list = await getProjectListWithDetails(member.list_id);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  return { ok: true, member, list };
}

export async function getMemberStepsBundle({ listId, memberId }) {
  const ctx = await requireMemberWithList(memberId);
  if (!ctx.ok) return ctx;
  if (String(ctx.member.list_id) !== String(listId)) {
    return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  }
  const steps = await listMemberSteps(memberId);
  return { ok: true, status: 200, member: ctx.member, list: ctx.list, steps };
}

export async function addStep({ listId, memberId, title, description, kind, position, actor }) {
  const ctx = await getMemberStepsBundle({ listId, memberId });
  if (!ctx.ok) return ctx;
  const cleanTitle = cleanText(title);
  if (!cleanTitle) return { ok: false, status: 400, error: "crm.projectLists.steps.errors.titleRequired" };
  const stepKind = STEP_KINDS.includes(kind) ? kind : "contact";
  const steps = ctx.steps;
  let pos = Number.isFinite(Number(position)) && Number(position) > 0 ? Math.floor(Number(position)) : steps.length + 1;
  pos = Math.min(Math.max(1, pos), steps.length + 1);

  const created = await insertMemberStep({
    memberId,
    position: steps.length + 1, // appended, then moved to `pos` below
    title: cleanTitle,
    description: cleanText(description) || null,
    kind: stepKind,
  });

  const after = await listMemberSteps(memberId);
  const orderedIds = after.map((s) => s.id);
  const newIndex = orderedIds.indexOf(created.id);
  if (newIndex !== -1) {
    orderedIds.splice(newIndex, 1);
    orderedIds.splice(pos - 1, 0, created.id);
    await reorderMemberStepPositions(memberId, orderedIds);
  }

  const final = await getMemberStepById(created.id);
  await timeline({
    cid: ctx.member.contact_cid,
    eventType: "crm_list_step_added",
    description: `Step added: ${cleanTitle}`,
    actorCid: actor?.cid ?? null,
    meta: { listId: ctx.list.id, projectId: ctx.list.project_id, memberId, stepId: final?.id },
  });
  return { ok: true, status: 201, step: final };
}

function finalStatus(status) {
  return status === "done" || status === "no_answer" || status === "declined";
}

export async function updateStep({ listId, memberId, stepId, patch = {}, actor }) {
  const ctx = await getMemberStepsBundle({ listId, memberId });
  if (!ctx.ok) return ctx;
  const step = await getMemberStepById(stepId);
  if (!step || String(step.member_id) !== String(memberId)) {
    return { ok: false, status: 404, error: "crm.projectLists.steps.errors.notFound" };
  }

  const updates = {};
  if (patch.title !== undefined) {
    const t = cleanText(patch.title);
    if (!t) return { ok: false, status: 400, error: "crm.projectLists.steps.errors.titleRequired" };
    updates.title = t;
  }
  if (patch.description !== undefined) updates.description = cleanText(patch.description) || null;
  if (patch.kind !== undefined && STEP_KINDS.includes(patch.kind)) updates.kind = patch.kind;
  if (patch.response !== undefined) updates.response = cleanText(patch.response) || null;
  if (patch.dueAt !== undefined) updates.dueAt = cleanDate(patch.dueAt);
  if (patch.meetingAt !== undefined) updates.meetingAt = cleanDate(patch.meetingAt);
  if (patch.attendees !== undefined) updates.attendees = normalizeAttendees(patch.attendees);
  if (patch.meetingNote !== undefined) updates.meetingNote = cleanText(patch.meetingNote) || null;

  const nextStatus = patch.status !== undefined ? patch.status : step.status;
  if (patch.status !== undefined) {
    if (!STEP_STATUSES.includes(patch.status)) {
      return { ok: false, status: 400, error: "crm.projectLists.steps.errors.statusInvalid" };
    }
    updates.status = patch.status;
  }

  const effectiveKind = updates.kind ?? step.kind;
  const effectiveMeetingNote = updates.meetingNote !== undefined ? updates.meetingNote : (step.meeting_note || null);
  if (effectiveKind === "meeting" && nextStatus === "done" && !cleanText(effectiveMeetingNote)) {
    return { ok: false, status: 400, error: "crm.projectLists.steps.errors.meetingNoteRequired" };
  }

  if (patch.status !== undefined) {
    if (finalStatus(nextStatus) && !finalStatus(step.status)) {
      updates.doneAt = new Date().toISOString();
      updates.doneBy = actor?.cid ?? null;
    } else if (nextStatus === "todo") {
      updates.doneAt = null;
      updates.doneBy = null;
    }
  }

  const before = step;
  const updated = await updateMemberStep(stepId, updates);

  // Timeline: exactly one event per step change call.
  const meta = { listId: ctx.list.id, projectId: ctx.list.project_id, memberId, stepId };
  const statusChanged = patch.status !== undefined && patch.status !== before.status;
  const responseChanged = patch.response !== undefined && (cleanText(patch.response) || "") !== (before.response || "");
  const noteChanged = patch.meetingNote !== undefined && (cleanText(patch.meetingNote) || "") !== (before.meeting_note || "");
  if (statusChanged || responseChanged || noteChanged) {
    let eventType = "crm_list_step_response";
    let description = `Step ${before.position} "${before.title}" updated`;
    if (statusChanged) {
      eventType =
        patch.status === "done" ? "crm_list_step_done" :
        patch.status === "no_answer" ? "crm_list_step_no_answer" :
        patch.status === "declined" ? "crm_list_step_declined" : "crm_list_step_reopened";
      description = `Step ${before.position} "${before.title}" → ${patch.status}`;
    } else if (noteChanged) {
      eventType = "crm_list_meeting_note";
      description = `Meeting note on step ${before.position} "${before.title}"`;
    } else if (responseChanged) {
      eventType = "crm_list_step_response";
      description = `Response on step ${before.position} "${before.title}"`;
    }
    await timeline({
      cid: ctx.member.contact_cid,
      eventType,
      description,
      actorCid: actor?.cid ?? null,
      meta: responseChanged ? { ...meta, response: cleanText(patch.response) || null } : meta,
    });
  }

  return { ok: true, status: 200, step: updated };
}

export async function moveStep({ listId, memberId, stepId, direction }) {
  const ctx = await getMemberStepsBundle({ listId, memberId });
  if (!ctx.ok) return ctx;
  const steps = ctx.steps;
  const idx = steps.findIndex((s) => String(s.id) === String(stepId));
  if (idx === -1) return { ok: false, status: 404, error: "crm.projectLists.steps.errors.notFound" };
  const swapWith = direction === "up" ? idx - 1 : direction === "down" ? idx + 1 : -1;
  if (swapWith < 0 || swapWith >= steps.length) return { ok: true, status: 200, steps };
  const orderedIds = steps.map((s) => s.id);
  [orderedIds[idx], orderedIds[swapWith]] = [orderedIds[swapWith], orderedIds[idx]];
  await reorderMemberStepPositions(memberId, orderedIds);
  return { ok: true, status: 200, steps: await listMemberSteps(memberId) };
}

export async function reorderSteps({ listId, memberId, orderedIds }) {
  const ctx = await getMemberStepsBundle({ listId, memberId });
  if (!ctx.ok) return ctx;
  const currentIds = ctx.steps.map((s) => s.id);
  const set = new Set(orderedIds || []);
  const ids = orderedIds || [];
  if (ids.length !== set.size || currentIds.length !== set.size || !currentIds.every((id) => set.has(id))) {
    return { ok: false, status: 400, error: "crm.projectLists.steps.errors.reorderInvalid" };
  }
  await reorderMemberStepPositions(memberId, orderedIds);
  return { ok: true, status: 200, steps: await listMemberSteps(memberId) };
}

/** The derived figures (current step, next action, last response), same rules everywhere. */
export function deriveStepSummary(steps = []) {
  const { currentStep, lastResponse, nextActionAt } = deriveMemberSteps(steps);
  return { currentStep, lastResponse, nextActionAt };
}
