/**
 * audit_log — the ONE way to record who archived, restored, deleted or
 * exported something (REPOSITORY layer).
 *
 * Shared by every CRM workstream (calls, forms, CRM records, contact lists,
 * organisations, exports). Do not write another `INSERT INTO audit_log`: call
 * `writeAuditLog`, and extend it here if a new need appears.
 *
 * It reuses the existing row insert of `src/models/taskAuditLogStore.js`, so the
 * table is written in exactly one place.
 *
 *   await writeAuditLog({
 *     entityType: "form_run",
 *     entityId: run.id,
 *     action: "archive",            // archive | restore | delete | export | …
 *     userId: session.cid,
 *     userName: session.name,
 *     details: run.name,            // short human-readable line
 *     metadata: { reason: "…" },    // optional, stored as JSON text
 *   });
 */

import { insertAuditLogRow } from "@/models/taskAuditLogStore";

/** Actions the CRM rebuild records. Others are allowed; these are the usual ones. */
export const AUDIT_ACTIONS = Object.freeze(["archive", "restore", "delete", "export"]);

function requiredText(name, value) {
  const text = value === null || value === undefined ? "" : String(value).trim();
  if (!text) throw new Error(`writeAuditLog: "${name}" is required`);
  return text;
}

/**
 * Append one audit_log row. Throws when entityType, entityId, action or userId
 * is missing, so an audit row is never written half-empty.
 */
export async function writeAuditLog({
  entityType,
  entityId,
  action,
  userId,
  userName = "",
  details = null,
  metadata = null,
} = {}) {
  const metadataJson =
    metadata === null || metadata === undefined
      ? null
      : typeof metadata === "string"
        ? metadata
        : JSON.stringify(metadata);

  return insertAuditLogRow(
    requiredText("entityType", entityType),
    requiredText("entityId", entityId),
    requiredText("userId", userId),
    userName ? String(userName) : "",
    requiredText("action", action),
    details === null || details === undefined ? null : String(details),
    metadataJson,
  );
}

export default { writeAuditLog, AUDIT_ACTIONS };
