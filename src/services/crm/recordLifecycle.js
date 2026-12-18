/**
 * CRM records — archive, restore, delete (SERVICE layer).
 *
 * Archive before delete: a CRM record is deleted for good only once archived
 * and only when nothing hangs off it (see `CRM_RECORDS` in
 * `@/models/crm/recordLifecycle`). Contacts are never touched. Every archive,
 * restore and delete is written to `audit_log` as entity type `crm_<kind>`.
 *
 * Each function answers { ok: true } or { ok: false, status, error } where
 * `error` is a translation key.
 */
import {
  getCrmRecordLifecycle,
  archiveCrmRecordRow,
  restoreCrmRecordRow,
  deleteArchivedCrmRecordRow,
} from "@/models/crm/recordLifecycle";
import { recordAudit } from "@/services/audit/recordAudit";
import { assertCanDelete } from "@/services/archive/deleteGuard";

const NOT_FOUND = { ok: false, status: 404, error: "errors.archive.notFound" };

function audit(kind, record, action, actor) {
  return recordAudit({
    entityType: `crm_${kind}`, entityId: record.id, action,
    userId: actor?.cid, userName: actor?.name, details: record.label,
  });
}

/** action: "archive" | "restore". Archiving an archived record (or the reverse) is a quiet no-op. */
export async function changeCrmRecordLifecycle(kind, id, action, actor) {
  if (action !== "archive" && action !== "restore") {
    return { ok: false, status: 400, error: "errors.archive.unknownAction" };
  }
  const record = await getCrmRecordLifecycle(kind, id);
  if (!record) return NOT_FOUND;

  const changed = action === "archive"
    ? await archiveCrmRecordRow(kind, id, actor?.cid)
    : await restoreCrmRecordRow(kind, id);
  if (changed.rows?.length) await audit(kind, record, action, actor);
  return { ok: true };
}

/** Permanently delete an archived record with no history. */
export async function deleteCrmRecord(kind, id, actor) {
  const record = await getCrmRecordLifecycle(kind, id);
  if (!record) return NOT_FOUND;

  const verdict = assertCanDelete(kind, { archived: record.archived, hasPeople: record.has_history });
  if (!verdict.ok) return verdict;

  await deleteArchivedCrmRecordRow(kind, id);
  await audit(kind, record, "delete", actor);
  return { ok: true };
}
