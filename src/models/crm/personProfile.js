import db from "@/lib/db";

/**
 * The person pop-up's own reads (MODEL layer): the details a person gave us
 * and their submissions to calls. Everything else the pop-up shows is read
 * through the People list, the contact emails, the LMS registrations and the
 * timeline models that already own it.
 */

/** Every detail a live contact carries (null when the contact is gone). */
export async function selectPersonDetails(cid) {
  const result = await db.execute({
    sql: `SELECT c.cid, c.name, c.email, c.phone, c.alternative_phone, c.role, c.status,
                 c.dob, c.gender, c.country, c.address, c.language, c.created_at
          FROM contacts c
          WHERE c.cid = ? AND COALESCE(c.deleted, 0) = 0 AND c.deleted_at IS NULL`,
    args: [cid],
  });
  return result.rows?.[0] || null;
}

/**
 * Every submission of one person, oldest first, with its call. `run_name` and
 * `form_id` are null when the call has since been deleted.
 */
export async function selectSubmissionsForContact(cid) {
  const result = await db.execute({
    sql: `SELECT s.id, s.run_id, s.status, s.submitted_at, s.data,
                 r.name AS run_name, r.form_id, r.id AS run_found
          FROM platform_form_submissions s
          LEFT JOIN platform_form_runs r ON r.id = s.run_id
          WHERE s.submitter_id = ?
          ORDER BY s.submitted_at ASC NULLS LAST, s.id ASC`,
    args: [cid],
  });
  return result.rows || [];
}
