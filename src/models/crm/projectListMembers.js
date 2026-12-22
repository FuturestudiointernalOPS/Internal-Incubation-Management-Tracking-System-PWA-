/**
 * CRM project list members model — data access for list members.
 * SQL only; no decisions, no HTTP.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";
import { deriveMemberSteps } from "./listStepDerivation";

function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === "object") return value;
  if (typeof value === "string") {
    try { return JSON.parse(value) ?? fallback; } catch { return fallback; }
  }
  return fallback;
}

export async function listProjectListMembers(listId, { status = "active" } = {}) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT m.*,
            c.name AS contact_name,
            c.email AS contact_email,
            c.phone AS contact_phone
          FROM crm_list_members m
          JOIN contacts c ON c.cid = m.contact_cid
          WHERE m.list_id = ? AND m.status = ?
          ORDER BY m.created_at DESC`,
    args: [listId, status],
  });
  const members = result.rows || [];
  if (members.length === 0) return [];

  const ids = members.map((m) => m.id);
  const ph = ids.map(() => "?").join(", ");
  const stepsRes = await db.execute({
    sql: `SELECT s.*, c.name AS done_by_name
          FROM crm_list_member_steps s
          LEFT JOIN contacts c ON c.cid = s.done_by
          WHERE s.member_id IN (${ph})
          ORDER BY s.position ASC`,
    args: ids,
  });
  const byMember = new Map();
  for (const row of stepsRes.rows || []) {
    const key = String(row.member_id);
    if (!byMember.has(key)) byMember.set(key, []);
    byMember.get(key).push({ ...row, attendees: parseJson(row.attendees, []) });
  }

  // Two queries in all (members, then every member's steps), never one per row.
  return members.map((m) => {
    const steps = byMember.get(String(m.id)) || [];
    const derived = deriveMemberSteps(steps);
    return {
      ...m,
      steps,
      current_step: derived.currentStep,
      last_response: derived.lastResponse,
      next_action_at: derived.nextActionAt,
      last_step_done_by: derived.lastDoneBy,
      last_step_done_by_cid: derived.lastDoneByCid,
    };
  });
}

export async function findProjectListMember(listId, contactCid) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT * FROM crm_list_members WHERE list_id = ? AND contact_cid = ?",
    args: [listId, contactCid],
  });
  return result?.rows?.[0] ?? null;
}

export async function getProjectListMemberById(memberId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT * FROM crm_list_members WHERE id = ?",
    args: [memberId],
  });
  return result?.rows?.[0] ?? null;
}

export async function insertProjectListMember({
  listId,
  contactCid,
  organisation,
  jobTitle,
  description,
  fieldValues,
  addedVia,
  importId,
  createdBy,
}) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `INSERT INTO crm_list_members
            (list_id, contact_cid, organisation, job_title, description, field_values, added_via, import_id, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          RETURNING *`,
    args: [
      listId,
      contactCid,
      organisation ?? null,
      jobTitle ?? null,
      description ?? null,
      JSON.stringify(fieldValues && typeof fieldValues === "object" ? fieldValues : {}),
      addedVia ?? "manual",
      importId ?? null,
      createdBy ?? null,
    ],
  });
  return result?.rows?.[0] ?? null;
}

export async function updateProjectListMember(memberId, { organisation, jobTitle, description, fieldValues }) {
  await ensureCrmProjectListsSchema();
  const sets = [];
  const args = [];
  if (organisation !== undefined) {
    sets.push("organisation = ?");
    args.push(organisation ?? null);
  }
  if (jobTitle !== undefined) {
    sets.push("job_title = ?");
    args.push(jobTitle ?? null);
  }
  if (description !== undefined) {
    sets.push("description = ?");
    args.push(description ?? null);
  }
  if (fieldValues !== undefined) {
    sets.push("field_values = ?");
    args.push(JSON.stringify(fieldValues && typeof fieldValues === "object" ? fieldValues : {}));
  }
  if (sets.length === 0) return getProjectListMemberById(memberId);
  sets.push("updated_at = NOW()");
  args.push(memberId);
  const result = await db.execute({
    sql: `UPDATE crm_list_members SET ${sets.join(", ")} WHERE id = ? RETURNING *`,
    args,
  });
  return result?.rows?.[0] ?? null;
}

export async function setProjectListMemberStatus(memberId, status) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "UPDATE crm_list_members SET status = ?, updated_at = NOW() WHERE id = ? RETURNING *",
    args: [status, memberId],
  });
  return result?.rows?.[0] ?? null;
}

export async function getContactEmailByCid(cid) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT cid, email FROM contacts WHERE cid = ?",
    args: [cid],
  });
  return result?.rows?.[0] ?? null;
}

/** The person's active memberships, one row per list (member id + list id). */
export async function listActiveMembershipsForContact(contactCid) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT id AS member_id, list_id FROM crm_list_members WHERE contact_cid = ? AND status = 'active'",
    args: [contactCid],
  });
  return result.rows || [];
}
