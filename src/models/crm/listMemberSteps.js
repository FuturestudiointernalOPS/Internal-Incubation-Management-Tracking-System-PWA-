/**
 * CRM list member steps model — SQL only.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";

function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function normalizeStep(row) {
  if (!row) return row;
  return { ...row, attendees: parseJson(row.attendees, []) };
}

export async function listMemberSteps(memberId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT s.*, c.name AS done_by_name
          FROM crm_list_member_steps s
          LEFT JOIN contacts c ON c.cid = s.done_by
          WHERE s.member_id = ?
          ORDER BY s.position ASC`,
    args: [memberId],
  });
  return (result?.rows || []).map(normalizeStep);
}

export async function getMemberStepById(stepId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT s.*, c.name AS done_by_name
          FROM crm_list_member_steps s
          LEFT JOIN contacts c ON c.cid = s.done_by
          WHERE s.id = ?`,
    args: [stepId],
  });
  return normalizeStep(result?.rows?.[0] ?? null);
}

export async function countMemberSteps(memberId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT COUNT(*) AS count FROM crm_list_member_steps WHERE member_id = ?",
    args: [memberId],
  });
  return Number(result?.rows?.[0]?.count ?? 0);
}

export async function insertMemberStep({
  memberId,
  position,
  title,
  description,
  kind,
  status = "todo",
  response = null,
  dueAt = null,
  doneAt = null,
  doneBy = null,
  meetingAt = null,
  attendees = [],
  meetingNote = null,
}) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `INSERT INTO crm_list_member_steps
            (member_id, position, title, description, kind, status, response, due_at, done_at, done_by, meeting_at, attendees, meeting_note)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          RETURNING *`,
    args: [
      memberId,
      position,
      title,
      description ?? null,
      kind,
      status,
      response ?? null,
      dueAt ?? null,
      doneAt ?? null,
      doneBy ?? null,
      meetingAt ?? null,
      JSON.stringify(Array.isArray(attendees) ? attendees : []),
      meetingNote ?? null,
    ],
  });
  return normalizeStep(result?.rows?.[0] ?? null);
}

export async function copyTemplateStepsForMemberRows(memberId, templates = []) {
  await ensureCrmProjectListsSchema();
  for (let i = 0; i < templates.length; i += 1) {
    const t = templates[i];
    await insertMemberStep({
      memberId,
      position: i + 1,
      title: t.title,
      description: t.description ?? null,
      kind: t.kind || "contact",
      status: "todo",
    });
  }
}

export async function updateMemberStep(stepId, patch = {}) {
  await ensureCrmProjectListsSchema();
  const sets = [];
  const args = [];
  const map = {
    title: "title",
    description: "description",
    kind: "kind",
    status: "status",
    response: "response",
    dueAt: "due_at",
    doneAt: "done_at",
    doneBy: "done_by",
    meetingAt: "meeting_at",
    meetingNote: "meeting_note",
  };
  for (const [key, col] of Object.entries(map)) {
    if (patch[key] !== undefined) {
      sets.push(`${col} = ?`);
      args.push(patch[key]);
    }
  }
  if (patch.attendees !== undefined) {
    sets.push("attendees = ?");
    args.push(JSON.stringify(Array.isArray(patch.attendees) ? patch.attendees : []));
  }
  if (sets.length === 0) return getMemberStepById(stepId);
  sets.push("updated_at = NOW()");
  args.push(stepId);
  const result = await db.execute({
    sql: `UPDATE crm_list_member_steps SET ${sets.join(", ")} WHERE id = ? RETURNING *`,
    args,
  });
  return normalizeStep(result?.rows?.[0] ?? null);
}

export async function reorderMemberStepPositions(memberId, orderedIds) {
  await ensureCrmProjectListsSchema();
  // One statement: UNIQUE (member_id, position) is DEFERRABLE, so it is checked
  // once the whole renumbering is done. `updated_at` is left alone on purpose:
  // moving a step is not new activity (the "last response" rule reads it).
  await db.execute({
    sql: `UPDATE crm_list_member_steps s
            SET position = v.ord
          FROM unnest(?::uuid[]) WITH ORDINALITY AS v(id, ord)
          WHERE s.id = v.id AND s.member_id = ?`,
    args: [orderedIds.map(String), memberId],
  });
}
