/**
 * Platform forms — archive and permanent delete (SERVICE layer).
 *
 * Split out of `services/platform/forms.js`, which re-exports `deleteForm`.
 * ARCHIVE BEFORE DELETE: see `@/services/archive/deleteGuard`.
 */
import {
  archivePlatformForm,
  deletePlatformEmailLogsForForm,
  deletePlatformForm,
  deletePlatformSubmissionEvaluationsForForm,
  deletePlatformSubmissionReviewsForForm,
} from "@/models/forms";
import { getFormFootprint } from "@/models/formRuns/peopleFootprint";
import { recordAudit } from "@/services/audit/recordAudit";
import { assertCanDelete } from "@/services/archive/deleteGuard";

/**
 * Archive, or hard-delete when `permanent`.
 *
 * A permanent delete is ARCHIVE BEFORE DELETE: only an archived form whose
 * calls have no people (no submission, payment or course) may go — its runs
 * and their submissions would cascade with it. Anything else answers 409 with
 * a translated key. It removes the form's run submissions' email/review/
 * evaluation logs first (sections, fields, versions and runs cascade via FK).
 * Archive and delete are written to `audit_log`.
 *
 * @returns {Promise<{status: number, body: Object}>}
 */
export async function deleteForm({ id, permanent }, actor = null) {
  if (!id) {
    return { status: 400, body: { success: false, error: "id is required" } };
  }

  const formId = parseInt(id);
  const form = await getFormFootprint(formId);
  if (!form) return { status: 404, body: { success: false, error: "platformMisc.forms.notFound" } };
  const audit = (action) => recordAudit({ entityType: "form", entityId: formId, action, userId: actor?.cid, userName: actor?.name, details: form.name });

  if (permanent) {
    const verdict = assertCanDelete("form", { archived: form.status === "archived", hasPeople: form.has_people });
    if (!verdict.ok) return { status: verdict.status, body: { success: false, error: verdict.error } };

    await deletePlatformEmailLogsForForm(formId);
    await deletePlatformSubmissionReviewsForForm(formId);
    await deletePlatformSubmissionEvaluationsForForm(formId);
    await deletePlatformForm(formId);
    await audit("delete");
    return { status: 200, body: { success: true } };
  }

  await archivePlatformForm(formId);
  if (form.status !== "archived") await audit("archive");
  return { status: 200, body: { success: true } };
}
