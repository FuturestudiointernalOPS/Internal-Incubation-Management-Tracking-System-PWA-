/**
 * Where people came from — every candidate origin of a batch of people
 * (REPOSITORY layer). One query per source, never one per person:
 *
 *   submission     a call they applied through            (platform_form_submissions)
 *   invitation     a call they were invited to             (platform_form_run_invitations)
 *   group_invite   a group / programme invitation by email (v2_invitations)
 *   assignment     a call assigned to them personally      (platform_form_run_assignments)
 *   payment        a course they paid for                  (lms_registrations)
 *
 * Rows: { cid, kind, label, at, ref_id }. Picking the EARLIEST is the
 * service's decision (`pickEarliestOrigin`). Nothing is stored on `contacts`.
 */
import db from "@/lib/db";
import { ensureCheckoutSchema } from "@/models/lms/registrations/schema";

const placeholders = (count) => new Array(count).fill("?").join(",");

export async function getOriginCandidatesForContacts(cids) {
  const list = [...new Set((cids || []).filter(Boolean).map(String))];
  if (!list.length) return [];
  await ensureCheckoutSchema();
  const inList = placeholders(list.length);

  const queries = [
    db.execute({
      sql: `SELECT s.submitter_id AS cid, 'submission' AS kind, r.name AS label,
                   COALESCE(s.submitted_at, s.updated_at) AS at, CAST(s.run_id AS TEXT) AS ref_id
            FROM platform_form_submissions s
            JOIN platform_form_runs r ON r.id = s.run_id
            WHERE s.submitter_id IN (${inList}) AND s.status <> 'draft'`,
      args: list,
    }),
    db.execute({
      sql: `SELECT i.contact_cid AS cid, 'invitation' AS kind, r.name AS label,
                   i.created_at AS at, CAST(i.run_id AS TEXT) AS ref_id
            FROM platform_form_run_invitations i
            LEFT JOIN platform_form_runs r ON r.id = i.run_id
            WHERE i.contact_cid IN (${inList})`,
      args: list,
    }),
    db.execute({
      sql: `SELECT c.cid, 'group_invite' AS kind, COALESCE(p.name, v.group_name) AS label,
                   v.created_at AS at, v.program_id AS ref_id
            FROM v2_invitations v
            JOIN contacts c ON LOWER(c.email) = LOWER(v.email)
            LEFT JOIN v2_programs p ON CAST(p.id AS TEXT) = v.program_id
            WHERE c.cid IN (${inList})`,
      args: list,
    }),
    db.execute({
      sql: `SELECT a.target_id AS cid, 'assignment' AS kind, r.name AS label,
                   a.assigned_at AS at, CAST(a.run_id AS TEXT) AS ref_id
            FROM platform_form_run_assignments a
            JOIN platform_form_runs r ON r.id = a.run_id
            WHERE a.target_type = 'user' AND a.target_id IN (${inList})`,
      args: list,
    }),
    db.execute({
      sql: `SELECT g.user_cid AS cid, 'payment' AS kind, COALESCE(co.title, r.name) AS label,
                   g.created_at AS at, CAST(g.run_id AS TEXT) AS ref_id
            FROM lms_registrations g
            LEFT JOIN lms_courses co ON co.id = g.course_id
            LEFT JOIN platform_form_runs r ON r.id = g.run_id
            WHERE g.user_cid IN (${inList})`,
      args: list,
    }),
  ];

  const results = await Promise.all(queries);
  return results.flatMap((result) => result.rows || []);
}
