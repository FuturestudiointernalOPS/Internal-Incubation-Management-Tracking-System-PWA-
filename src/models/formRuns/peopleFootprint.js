/**
 * Does a call (run) or a form "have people"? (REPOSITORY layer)
 *
 * A call has people when it has a submission, a payment (`lms_registrations`
 * row carrying its run_id) or sells a course (`lms_course_id`). A form has
 * people when one of its calls has. Such records may be archived, never
 * deleted — the decision lives in `@/services/archive/deleteGuard`.
 *
 * `lms_registrations` and `lms_course_id` are created by the checkout's
 * self-healing schema, so it is ensured before any statement that reads them.
 */
import db from "@/lib/db";
import { ensureCheckoutSchema } from "@/models/lms/registrations/schema";

/** SQL boolean: does the run aliased `alias` have people? */
export function runHasPeopleSql(alias = "r") {
  return `(EXISTS (SELECT 1 FROM platform_form_submissions hp_s WHERE hp_s.run_id = ${alias}.id)
    OR EXISTS (SELECT 1 FROM lms_registrations hp_g WHERE hp_g.run_id = ${alias}.id)
    OR ${alias}.lms_course_id IS NOT NULL)`;
}

/** SQL boolean: does the form aliased `alias` have a call with people? */
export function formHasPeopleSql(alias = "f") {
  return `EXISTS (SELECT 1 FROM platform_form_runs hp_r WHERE hp_r.form_id = ${alias}.id AND ${runHasPeopleSql("hp_r")})`;
}

/** Make sure the columns/tables the footprint reads exist. */
export async function ensurePeopleFootprintSchema() {
  await ensureCheckoutSchema();
}

/**
 * { id, name, status, has_submissions, has_registrations, sells_course } for
 * one run, or null. The three reasons stay separate so the service (and its
 * tests) can name which one keeps the call.
 */
export async function getRunFootprint(runId) {
  await ensurePeopleFootprintSchema();
  const result = await db.execute({
    sql: `SELECT r.id, r.name, r.status,
            EXISTS (SELECT 1 FROM platform_form_submissions s WHERE s.run_id = r.id) AS has_submissions,
            EXISTS (SELECT 1 FROM lms_registrations g WHERE g.run_id = r.id) AS has_registrations,
            r.lms_course_id IS NOT NULL AS sells_course
          FROM platform_form_runs r WHERE r.id = ?`,
    args: [parseInt(runId)],
  });
  return result.rows[0] || null;
}

/** A run footprint "has people" for any of its three reasons. */
export function runFootprintHasPeople(run) {
  return Boolean(run?.has_submissions || run?.has_registrations || run?.sells_course);
}

/** { id, name, status, has_people } for one form, or null. */
export async function getFormFootprint(formId) {
  await ensurePeopleFootprintSchema();
  const result = await db.execute({
    sql: `SELECT f.id, f.name, f.status, ${formHasPeopleSql("f")} AS has_people
          FROM platform_forms f WHERE f.id = ?`,
    args: [parseInt(formId)],
  });
  return result.rows[0] || null;
}
