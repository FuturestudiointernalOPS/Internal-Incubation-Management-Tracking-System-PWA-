/**
 * Record an archive / restore / delete / export in `audit_log` AFTER the action
 * happened (SERVICE layer). Goes through the one writer, `writeAuditLog`.
 *
 * The action is already done when this runs, so a failed audit write is logged
 * and swallowed instead of turning a completed action into an error. A missing
 * actor is recorded as "system" (the writer refuses an empty userId).
 */
import { writeAuditLog } from "@/models/auditLog";

export async function recordAudit(entry) {
  try {
    await writeAuditLog({ ...entry, userId: entry?.userId || "system", userName: entry?.userName || "" });
    return true;
  } catch (error) {
    console.error("[audit_log] write failed:", error.message);
    return false;
  }
}
