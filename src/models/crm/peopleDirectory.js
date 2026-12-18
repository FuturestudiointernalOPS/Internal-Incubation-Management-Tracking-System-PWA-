/**
 * The central People list — one row per person (REPOSITORY layer).
 *
 * Every filter runs in SQL against the tables that already record it, so the
 * list stays one query per page whatever the size of the directory:
 *   runId        → applied through that call (a non-draft submission)
 *   notSelected  → a submission that was rejected (to `runId` when given)
 *   programId    → enrolled in that programme (participant_programs)
 *   context      → participant | facilitator | learner | founder
 *   cids         → restrict to these people (used by list-based filters)
 * Deleted contacts are never listed. Nothing is added to `contacts`.
 */
import db from "@/lib/db";

const LIVE_CONTACT = "COALESCE(c.deleted, 0) = 0 AND c.deleted_at IS NULL";

const CONTEXT_EXISTS = {
  participant: "EXISTS (SELECT 1 FROM participant_programs pp WHERE pp.participant_id = c.cid)",
  facilitator: `(EXISTS (SELECT 1 FROM v2_program_staff ps WHERE ps.staff_id = c.cid AND LOWER(COALESCE(ps.role, '')) LIKE '%facilitat%')
    OR EXISTS (SELECT 1 FROM contact_roles cr WHERE cr.contact_cid = c.cid AND cr.role = 'facilitator'))`,
  learner: "EXISTS (SELECT 1 FROM lms_enrollments le WHERE le.user_cid = c.cid)",
  founder: `(EXISTS (SELECT 1 FROM venture_members vm WHERE (vm.user_cid = c.cid OR vm.contact_id = c.cid) AND vm.removed_at IS NULL)
    OR EXISTS (SELECT 1 FROM contact_roles cr WHERE cr.contact_cid = c.cid AND cr.role = 'founder'))`,
};

/** The context kinds the list can filter on. */
export const PEOPLE_CONTEXTS = Object.keys(CONTEXT_EXISTS);

const placeholders = (count) => new Array(count).fill("?").join(",");

function buildPeopleFilter({ q, runId, notSelected, programId, context, cids, createdSince } = {}) {
  const conditions = [LIVE_CONTACT];
  const args = [];

  if (q) {
    conditions.push("(c.name ILIKE ? OR c.email ILIKE ? OR c.phone ILIKE ? OR c.phone_norm LIKE ?)");
    const like = `%${q}%`;
    args.push(like, like, like, `%${String(q).replace(/\D/g, "") || q}%`);
  }
  if (runId || notSelected) {
    const parts = ["s.submitter_id = c.cid"];
    if (runId) { parts.push("s.run_id = ?"); args.push(parseInt(runId)); }
    parts.push(notSelected ? "s.status = 'rejected'" : "s.status <> 'draft'");
    conditions.push(`EXISTS (SELECT 1 FROM platform_form_submissions s WHERE ${parts.join(" AND ")})`);
  }
  if (programId) {
    conditions.push("EXISTS (SELECT 1 FROM participant_programs pf WHERE pf.participant_id = c.cid AND LOWER(pf.program_id) = LOWER(?))");
    args.push(String(programId));
  }
  if (context && CONTEXT_EXISTS[context]) conditions.push(CONTEXT_EXISTS[context]);
  if (createdSince) {
    conditions.push("c.created_at >= ?");
    args.push(createdSince);
  }
  if (Array.isArray(cids)) {
    if (cids.length === 0) conditions.push("false");
    else { conditions.push(`c.cid IN (${placeholders(cids.length)})`); args.push(...cids); }
  }

  return { where: conditions.join(" AND "), args };
}

/** One page of people with the matching total as a window column (`total_count`). */
export async function selectPeoplePage(filters, { perPage, offset }) {
  const { where, args } = buildPeopleFilter(filters);
  return db.execute({
    sql: `SELECT c.cid, c.name, c.email, c.phone, c.alternative_phone, c.status, c.created_at,
                 COUNT(*) OVER () AS total_count
          FROM contacts c
          WHERE ${where}
          ORDER BY c.created_at DESC NULLS LAST, c.cid
          LIMIT ? OFFSET ?`,
    args: [...args, perPage, offset],
  });
}

/** Every matching person (cid, name, email, phone…) without paging — for list-based filters and exports. */
export async function selectPeople(filters) {
  const { where, args } = buildPeopleFilter(filters);
  return db.execute({
    sql: `SELECT c.cid, c.name, c.email, c.phone, c.alternative_phone, c.status, c.created_at
          FROM contacts c
          WHERE ${where}
          ORDER BY c.created_at DESC NULLS LAST, c.cid`,
    args,
  });
}

/** The calls and programmes the filter bar offers. */
export async function selectPeopleFilterOptions() {
  const [runs, programs] = await Promise.all([
    db.execute("SELECT id, name, status FROM platform_form_runs ORDER BY created_at DESC"),
    db.execute("SELECT CAST(id AS TEXT) AS id, name FROM v2_programs WHERE COALESCE(is_archived, 0) = 0 ORDER BY name ASC"),
  ]);
  return { runs: runs.rows || [], programs: programs.rows || [] };
}
