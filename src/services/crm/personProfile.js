/**
 * The person profile (SERVICE layer) — everything the CRM pop-up and the full
 * record's Profile tab show about one person, in one read: who they are, what
 * they gave us, what they answered, where they came from, their dated contexts
 * and their payments.
 *
 * Reads only. Each block follows the right that protects its data: form answers
 * are call data (`runs.view`), payments are LMS data (`lms.view`); a reader
 * without the right receives `null` for that block, not an empty list.
 */
import { listAllPeople } from "@/services/crm/peopleDirectory";
import { selectPersonDetails, selectSubmissionsForContact } from "@/models/crm/personProfile";
import { getFormFieldsByFormId } from "@/models/publicFormRuns";
import { listContactEmails } from "@/models/contactIdentity";
import { listRegistrationsForContact } from "@/models/lms/registrations";
import { toPurchase } from "@/models/lms/journey";
import { formAnswerPairs } from "@/lib/forms/answers";
import { isPlatformOwnerRole, isInternalStaffFamilyRole } from "@/lib/identity";
import { can } from "@/services/authorization/context";

/** The person's identity, of the only three: admin, staff or member. */
export function personIdentity(role) {
  if (isPlatformOwnerRole(role)) return "admin";
  if (isInternalStaffFamilyRole(role)) return "staff";
  return "member";
}

/**
 * Submissions + each form's fields → one block per submission, grouped by call:
 * `{ submissionId, status, submittedAt, call: { id, name, deleted }, answers }`.
 */
export function groupFormAnswers(submissions, fieldsByForm = {}, locale = "en") {
  return (submissions || []).map((submission) => ({
    submissionId: submission.id,
    status: submission.status || null,
    submittedAt: submission.submitted_at ? new Date(submission.submitted_at).toISOString() : null,
    call: {
      id: submission.run_id ?? null,
      name: submission.run_name || null,
      deleted: submission.run_found == null,
    },
    answers: formAnswerPairs(submission.data, fieldsByForm[submission.form_id] || [], locale),
  }));
}

async function readFormAnswers(cid, locale) {
  const submissions = await selectSubmissionsForContact(cid);
  const formIds = [...new Set(submissions.map((row) => row.form_id).filter((id) => id != null))];
  const fieldSets = await Promise.all(formIds.map((formId) => getFormFieldsByFormId(formId)));
  const fieldsByForm = Object.fromEntries(formIds.map((formId, index) => [formId, fieldSets[index].rows || []]));
  return groupFormAnswers(submissions, fieldsByForm, locale);
}

async function readPayments(cid) {
  return (await listRegistrationsForContact(cid)).map(toPurchase);
}

/** The profile of one live person, or null when there is no such person. */
export async function getPersonProfile(session, cid, { locale = "en" } = {}) {
  const details = await selectPersonDetails(cid);
  if (!details) return null;

  const [canSeeAnswers, canSeePayments] = await Promise.all([
    can(session, "runs", "view"),
    can(session, "lms", "view"),
  ]);
  const [[person], emails, formAnswers, payments] = await Promise.all([
    listAllPeople({ cids: [cid] }),
    listContactEmails(cid),
    canSeeAnswers ? readFormAnswers(cid, locale) : null,
    canSeePayments ? readPayments(cid) : null,
  ]);

  return {
    cid,
    name: details.name || null,
    identity: personIdentity(details.role),
    joinedAt: details.created_at ? new Date(details.created_at).toISOString() : null,
    details: {
      email: details.email || null,
      otherEmails: (emails || [])
        .map((row) => row.email)
        .filter((email) => email && email.toLowerCase() !== String(details.email || "").toLowerCase()),
      phone: details.phone || null,
      alternativePhone: details.alternative_phone || null,
      dateOfBirth: details.dob || null,
      gender: details.gender || null,
      country: details.country || null,
      address: details.address || null,
      language: details.language || null,
    },
    whatsapp: person?.whatsapp || null,
    cameFrom: person?.cameFrom || null,
    contexts: person?.contexts || [],
    formAnswers,
    payments,
  };
}
