/**
 * CRM project list members model — data access for list members.
 * SQL only; no decisions, no HTTP.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";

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
  return result.rows || [];
}

export async function findProjectListMember(listId, contactCid) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT * FROM crm_list_members WHERE list_id = ? AND contact_cid = ?",
    args: [listId, contactCid],
  });
  return result.rows?.[0] ?? null;
}

export async function getProjectListMemberById(memberId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT * FROM crm_list_members WHERE id = ?",
    args: [memberId],
  });
  return result.rows?.[0] ?? null;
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
  return result.rows?.[0] ?? null;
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
  return result.rows?.[0] ?? null;
}

export async function setProjectListMemberStatus(memberId, status) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "UPDATE crm_list_members SET status = ?, updated_at = NOW() WHERE id = ? RETURNING *",
    args: [status, memberId],
  });
  return result.rows?.[0] ?? null;
}

export async function getContactEmailByCid(cid) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT cid, email FROM contacts WHERE cid = ?",
    args: [cid],
  });
  return result.rows?.[0] ?? null;
}
