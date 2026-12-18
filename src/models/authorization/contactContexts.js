/**
 * PHASE UI-4c — a person's CONTEXTUAL RELATIONSHIPS (read-only projection).
 *
 * The correction this phase delivers: a person has ONE baseline identity
 * (Super Admin / Staff / Member) and MANY additive contexts — a program they
 * are enrolled in, a venture they belong to, a course they are taking. The
 * Permission Center showed only the identity, so a participant read as
 * "member" and their program access appeared nowhere.
 *
 * This module answers "which contexts does this person hold, and what are they
 * inside each one?" — using the SAME authority the Scope Engine enforces from
 * (`resolveScopeIds`, the data-layer predicates in ./scope.js), never the
 * capability cache and never a client projection:
 *
 *   venture  → venture_own   : venture_members ∪ venture_staff_assignments
 *   program  → program_assigned : participant_programs ∪ v2_program_staff
 *   course   → learning_own  : lms_enrollments (suspended excluded)
 *
 * Fail-soft, per context: a failing lookup is reported as `unavailable` for
 * that kind instead of being presented as "no memberships". An empty list and
 * an unknown list are different answers and the UI must be able to tell them
 * apart.
 *
 * No HTTP imports; SQL lives here (MVC: models only).
 */

import db from "@/lib/db";
import { resolveScopeIds, SCOPE_POLICIES } from "@/services/authorization/scope";

/** A pathological membership list must not blow up the payload or the query. */
const MAX_IDS = 60;

const placeholders = (count) => new Array(count).fill("?").join(",");

async function ventureLabels(ids) {
  const result = await db.execute({
    // company_name is the canonical label; the legacy `name` column is only a
    // fallback (it can still hold an intake Run's name).
    sql: `SELECT CAST(venture_id AS TEXT) AS id,
                 COALESCE(NULLIF(company_name, ''), name, CAST(venture_id AS TEXT)) AS label
          FROM ventures
          WHERE CAST(venture_id AS TEXT) IN (${placeholders(ids.length)})`,
    args: ids,
  });
  return Object.fromEntries(result.rows.map((row) => [String(row.id), row.label]));
}

async function programLabels(ids) {
  const result = await db.execute({
    sql: `SELECT CAST(id AS TEXT) AS id, name AS label
          FROM v2_programs
          WHERE CAST(id AS TEXT) IN (${placeholders(ids.length)})`,
    args: ids,
  });
  return Object.fromEntries(result.rows.map((row) => [String(row.id), row.label]));
}

async function courseLabels(ids) {
  const result = await db.execute({
    sql: `SELECT CAST(id AS TEXT) AS id, title AS label
          FROM lms_courses
          WHERE CAST(id AS TEXT) IN (${placeholders(ids.length)})`,
    args: ids,
  });
  return Object.fromEntries(result.rows.map((row) => [String(row.id), row.label]));
}

/**
 * What the person IS inside each venture. A membership row wins; a delegated
 * staff assignment answers only when no membership exists (founders and team
 * members are members, coaches/advisors are assignments).
 */
async function ventureRoles(cid, ids) {
  const roles = {};
  const membershipResult = await db.execute({
    sql: `SELECT CAST(venture_id AS TEXT) AS id, member_type, is_owner
          FROM venture_members
          WHERE (user_cid = ? OR contact_id = ?) AND removed_at IS NULL
            AND CAST(venture_id AS TEXT) IN (${placeholders(ids.length)})`,
    args: [cid, cid, ...ids],
  });
  for (const row of membershipResult.rows) {
    const key = String(row.id);
    const owner = row.is_owner === true || Number(row.is_owner) === 1;
    roles[key] = owner ? "founder" : row.member_type || "team_member";
  }
  // venture_staff_assignments stores the delegated responsibility in
  // `responsibility_code` (there is no `role` column — it was renamed when the
  // responsibility+scope model landed). Every other reader uses that column.
  const staffResult = await db.execute({
    sql: `SELECT CAST(venture_id AS TEXT) AS id, responsibility_code
          FROM venture_staff_assignments
          WHERE staff_contact_id = ? AND status = 'active'
            AND CAST(venture_id AS TEXT) IN (${placeholders(ids.length)})`,
    args: [cid, ...ids],
  });
  for (const row of staffResult.rows) {
    const key = String(row.id);
    if (!roles[key]) roles[key] = row.responsibility_code || "venture_staff";
  }
  return roles;
}

/** Participant (enrolled) or the program-staff role (assigned; email-tolerant). */
async function programRoles(cid, email, ids) {
  const roles = {};
  const participantResult = await db.execute({
    sql: `SELECT CAST(program_id AS TEXT) AS id
          FROM participant_programs
          WHERE participant_id = ? AND CAST(program_id AS TEXT) IN (${placeholders(ids.length)})`,
    args: [cid, ...ids],
  });
  for (const row of participantResult.rows) roles[String(row.id)] = "participant";
  const programStaffResult = await db.execute({
    sql: `SELECT CAST(program_id AS TEXT) AS id, role
          FROM v2_program_staff
          WHERE (staff_id = ? OR LOWER(TRIM(staff_id)) = LOWER(?))
            AND CAST(program_id AS TEXT) IN (${placeholders(ids.length)})`,
    args: [cid, email || cid, ...ids],
  });
  for (const row of programStaffResult.rows) roles[String(row.id)] = row.role || "program_staff";
  return roles;
}

const policyFacts = (policyKey) => ({
  scopePolicy: policyKey,
  scopeImplemented: Boolean(SCOPE_POLICIES[policyKey]?.implemented),
});

/**
 * Every context this person holds, newest information first-class.
 *
 * @returns {Promise<{contexts: Array, unavailable: string[]}>}
 *   contexts: [{ type, id, label, role, scopePolicy, scopeImplemented }]
 *   unavailable: context kinds whose lookup failed (never silently "none")
 */
export async function getContactContexts(cid, { email = null } = {}) {
  if (!cid) return { contexts: [], unavailable: [] };

  const [ventureIds, programIds, courseIds] = await Promise.all([
    resolveScopeIds("venture_own", cid, { email }),
    resolveScopeIds("program_assigned", cid, { email }),
    resolveScopeIds("learning_own", cid, { email }),
  ]);

  const unavailable = [];
  if (ventureIds === null) unavailable.push("venture");
  if (programIds === null) unavailable.push("program");
  if (courseIds === null) unavailable.push("course");

  const contexts = [];
  const take = (ids) => (Array.isArray(ids) ? ids.slice(0, MAX_IDS) : []);

  const ventures = take(ventureIds);
  if (ventures.length) {
    const [labels, roles] = await Promise.all([
      ventureLabels(ventures),
      ventureRoles(cid, ventures),
    ]);
    for (const id of ventures) {
      contexts.push({
        type: "venture",
        id,
        label: labels[id] || id,
        role: roles[id] || "member",
        ...policyFacts("venture_own"),
      });
    }
  }

  const programs = take(programIds);
  if (programs.length) {
    const [labels, roles] = await Promise.all([
      programLabels(programs),
      programRoles(cid, email, programs),
    ]);
    for (const id of programs) {
      contexts.push({
        type: "program",
        id,
        label: labels[id] || id,
        role: roles[id] || "participant",
        ...policyFacts("program_assigned"),
      });
    }
  }

  const courses = take(courseIds);
  if (courses.length) {
    const labels = await courseLabels(courses);
    for (const id of courses) {
      contexts.push({
        type: "course",
        id,
        label: labels[id] || id,
        role: "learner",
        ...policyFacts("learning_own"),
      });
    }
  }

  return { contexts, unavailable };
}

/**
 * DATED CONTEXT HISTORY of a batch of people — what each person did, where,
 * and when (read-only, one query per source, never one per person).
 *
 * Rows: { cid, kind, context_type, context_id, label, since, until, status }
 *   kind: participant | facilitator | learner | founder
 * Ended contexts are kept: this is a history, not the current scope. Merging
 * duplicates and ordering by start date is `buildContextHistory` in
 * `@/services/crm/peopleDirectory`.
 */
export async function getContextHistoryRowsForContacts(cids) {
  const list = [...new Set((cids || []).filter(Boolean).map(String))];
  if (!list.length) return [];
  const inList = placeholders(list.length);

  const queries = [
    db.execute({
      sql: `SELECT pp.participant_id AS cid, 'participant' AS kind, 'program' AS context_type,
                   pp.program_id AS context_id, p.name AS label,
                   COALESCE(pp.accepted_at, pp.enrolled_at, pp.assigned_at, pp.applied_at) AS since,
                   pp.completed_at AS until, pp.status
            FROM participant_programs pp
            LEFT JOIN v2_programs p ON CAST(p.id AS TEXT) = pp.program_id
            WHERE pp.participant_id IN (${inList})`,
      args: list,
    }),
    db.execute({
      sql: `SELECT ps.staff_id AS cid, 'facilitator' AS kind, 'program' AS context_type,
                   CAST(ps.program_id AS TEXT) AS context_id, p.name AS label,
                   ps.created_at AS since, NULL AS until, 'active' AS status
            FROM v2_program_staff ps
            LEFT JOIN v2_programs p ON p.id = ps.program_id
            WHERE ps.staff_id IN (${inList}) AND LOWER(COALESCE(ps.role, '')) LIKE '%facilitat%'`,
      args: list,
    }),
    db.execute({
      sql: `SELECT e.user_cid AS cid, 'learner' AS kind, 'course' AS context_type,
                   CAST(e.course_id AS TEXT) AS context_id, co.title AS label,
                   e.enrolled_at AS since, e.completed_at AS until, e.status
            FROM lms_enrollments e
            LEFT JOIN lms_courses co ON co.id = e.course_id
            WHERE e.user_cid IN (${inList})`,
      args: list,
    }),
    db.execute({
      sql: `SELECT COALESCE(vm.user_cid, vm.contact_id) AS cid, vm.contact_id AS alt_cid, 'founder' AS kind,
                   'venture' AS context_type, CAST(vm.venture_id AS TEXT) AS context_id,
                   COALESCE(NULLIF(v.company_name, ''), v.name) AS label,
                   COALESCE(vm.joined_at, vm.created_at) AS since, vm.removed_at AS until,
                   CASE WHEN vm.removed_at IS NULL THEN 'active' ELSE 'ended' END AS status
            FROM venture_members vm
            LEFT JOIN ventures v ON CAST(v.venture_id AS TEXT) = CAST(vm.venture_id AS TEXT)
            WHERE vm.user_cid IN (${inList}) OR vm.contact_id IN (${inList})`,
      args: [...list, ...list],
    }),
    db.execute({
      sql: `SELECT cr.contact_cid AS cid, cr.role AS kind, cr.context_type, cr.context_id,
                   COALESCE(p.name, NULLIF(v.company_name, ''), v.name) AS label,
                   COALESCE(cr.started_at, cr.created_at) AS since, cr.ended_at AS until,
                   CASE WHEN cr.is_current THEN 'active' ELSE 'ended' END AS status
            FROM contact_roles cr
            LEFT JOIN v2_programs p ON cr.context_type = 'program' AND CAST(p.id AS TEXT) = cr.context_id
            LEFT JOIN ventures v ON cr.context_type = 'venture' AND CAST(v.venture_id AS TEXT) = cr.context_id
            WHERE cr.contact_cid IN (${inList}) AND cr.role IN ('facilitator', 'founder')`,
      args: list,
    }),
  ];

  const results = await Promise.all(queries);
  const wanted = new Set(list);
  return results.flatMap((result) => result.rows || []).map((row) => {
    // A venture membership may carry the person on either column.
    if (!wanted.has(String(row.cid)) && row.alt_cid && wanted.has(String(row.alt_cid))) {
      return { ...row, cid: row.alt_cid };
    }
    return row;
  });
}
