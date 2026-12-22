/**
 * CRM list member notes model — SQL only.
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

function normalizeNote(row) {
  if (!row) return row;
  return { ...row, links: parseJson(row.links, []) };
}

export async function listMemberNotes(memberId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT n.*, c.name AS created_by_name
          FROM crm_list_member_notes n
          LEFT JOIN contacts c ON c.cid = n.created_by
          WHERE n.member_id = ?
          ORDER BY n.created_at DESC`,
    args: [memberId],
  });
  return (result?.rows || []).map(normalizeNote);
}

export async function getMemberNoteById(noteId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT n.*, c.name AS created_by_name
          FROM crm_list_member_notes n
          LEFT JOIN contacts c ON c.cid = n.created_by
          WHERE n.id = ?`,
    args: [noteId],
  });
  return normalizeNote(result?.rows?.[0] ?? null);
}

export async function insertMemberNote({ memberId, body, links = [], createdBy }) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `INSERT INTO crm_list_member_notes (member_id, body, links, created_by)
          VALUES (?, ?, ?, ?)
          RETURNING *`,
    args: [memberId, body, JSON.stringify(Array.isArray(links) ? links : []), createdBy ?? null],
  });
  return normalizeNote(result?.rows?.[0] ?? null);
}

export async function deleteMemberNote(noteId) {
  await ensureCrmProjectListsSchema();
  await db.execute({ sql: "DELETE FROM crm_list_member_notes WHERE id = ?", args: [noteId] });
}
