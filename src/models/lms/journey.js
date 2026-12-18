import { getLearnerCourses } from "@/services/lms/learning";
import { getCertificatesForLearner } from "./certificates";
import { listRegistrationsForContact } from "./registrations";

/**
 * CRM LEARNING JOURNEY (Phase 7)
 *
 * The complete, traceable learning journey of one person — used by the CRM to
 * associate Person → Enrollment → Progress → Completion → Certificate. The
 * identity is the existing contacts.cid; the LMS is the authoritative source of
 * every progress/completion value (the CRM never recalculates anything).
 *
 * Purchases: the person's checkout registrations (`lms_registrations`), paid or
 * not, each with its course and call — see `toPurchase`.
 */
export async function getLearnerJourney(cid) {
  // Courses first: reading them issues any certificate still owed, which the
  // certificate read below must then see.
  const courses = await getLearnerCourses(cid);
  const [certificates, registrations] = await Promise.all([
    getCertificatesForLearner(cid),
    listRegistrationsForContact(cid),
  ]);

  return {
    courses: courses.map((courseEntry) => ({
      course: {
        id: courseEntry.course.id,
        title: courseEntry.course.title,
        thumbnail_url: courseEntry.course.thumbnail_url,
        status: courseEntry.course.status,
      },
      enrollment: courseEntry.enrollment
        ? {
            source: courseEntry.enrollment.source,
            status: courseEntry.enrollment.status,
            enrolled_at: courseEntry.enrollment.enrolled_at,
            completed_at: courseEntry.enrollment.completed_at,
          }
        : null,
      progress: courseEntry.progress
        ? {
            percent: courseEntry.progress.percent,
            status: courseEntry.progress.status,
            completedLessons: courseEntry.progress.completedLessons,
            totalLessons: courseEntry.progress.totalLessons,
          }
        : null,
      certificate: courseEntry.certificate
        ? {
            certificate_number: courseEntry.certificate.certificate_number,
            status: courseEntry.certificate.status,
            issued_at: courseEntry.certificate.issued_at,
          }
        : null,
    })),
    certificates: certificates.map((cert) => ({
      certificate_number: cert.certificate_number,
      course_title: cert.course_title,
      learner_name: cert.learner_name,
      status: cert.status,
      issued_at: cert.issued_at,
    })),
    purchases: registrations.map(toPurchase),
  };
}

/**
 * One registration row → the purchase the CRM and LMS screens show. A call that
 * no longer exists is flagged `deleted` instead of breaking the row.
 */
export function toPurchase(row) {
  const iso = (value) => (value ? new Date(value).toISOString() : null);
  return {
    id: row.id,
    reference: row.reference || null,
    amount: row.amount == null ? null : Number(row.amount),
    currency: row.currency || null,
    status: row.status || null,
    paidAt: iso(row.paid_at),
    failedAt: iso(row.failed_at),
    refundedAt: iso(row.refunded_at),
    createdAt: iso(row.created_at),
    course: row.course_id ? { id: String(row.course_id), title: row.course_title || null } : null,
    call: row.run_id == null
      ? null
      : { id: row.run_id, name: row.run_name || null, deleted: row.run_found == null },
  };
}
