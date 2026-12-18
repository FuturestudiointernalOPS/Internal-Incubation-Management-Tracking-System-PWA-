/**
 * ARCHIVE BEFORE DELETE — the one rule every deletable record follows.
 *
 * A record is deleted for good only when it is already archived AND nothing
 * that matters hangs off it (applicants, payments, a course, activity history,
 * linked people…). Calls, forms and every CRM record type ask this one check
 * instead of each writing its own, so the rule cannot drift between them.
 *
 *   assertCanDelete("run", { archived: true, hasPeople: false }) → { ok: true }
 *   assertCanDelete("run", { archived: false })                  → { ok: false, status: 409, error }
 *
 * `error` is a translation key under `errors.archive.*`. The kind only picks
 * the "why it must stay archived" wording; the rule is the same for all.
 */

export const DELETABLE_KINDS = ["run", "form", "lead", "opportunity", "organization", "segment", "automation"];

export function assertCanDelete(kind, { archived, hasPeople }) {
  if (!DELETABLE_KINDS.includes(kind)) throw new Error(`Unknown deletable kind: ${kind}`);
  if (!archived) return { ok: false, status: 409, error: "errors.archive.notArchived" };
  if (hasPeople) return { ok: false, status: 409, error: `errors.archive.keep.${kind}` };
  return { ok: true };
}
