/**
 * CRM project list imports model — data access for list import history.
 * SQL only; no decisions, no HTTP.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";

export async function insertProjectListImport({
  listId,
  sourceKind,
  sourceName,
  rowsRead,
  matched,
  created,
  toReview,
  skipped,
  details,
  createdBy,
}) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `INSERT INTO crm_list_imports
            (list_id, source_kind, source_name, rows_read, matched, created, to_review, skipped, details, created_by)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          RETURNING *`,
    args: [
      listId,
      sourceKind,
      sourceName ?? null,
      rowsRead ?? 0,
      matched ?? 0,
      created ?? 0,
      toReview ?? 0,
      skipped ?? 0,
      JSON.stringify(Array.isArray(details) ? details : []),
      createdBy ?? null,
    ],
  });
  return result.rows?.[0] ?? null;
}

export async function updateProjectListImport(importId, {
  rowsRead,
  matched,
  created,
  toReview,
  skipped,
  details,
}) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `UPDATE crm_list_imports
          SET rows_read = ?, matched = ?, created = ?, to_review = ?, skipped = ?, details = ?
          WHERE id = ?
          RETURNING *`,
    args: [
      rowsRead ?? 0,
      matched ?? 0,
      created ?? 0,
      toReview ?? 0,
      skipped ?? 0,
      JSON.stringify(Array.isArray(details) ? details : []),
      importId,
    ],
  });
  return result.rows?.[0] ?? null;
}

export async function listProjectListImports(listId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `SELECT i.*, c.name AS created_by_name
          FROM crm_list_imports i
          LEFT JOIN contacts c ON c.cid = i.created_by
          WHERE i.list_id = ?
          ORDER BY i.created_at DESC`,
    args: [listId],
  });
  return result.rows || [];
}
