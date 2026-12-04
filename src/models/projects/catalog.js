import db from "@/lib/db";

/**
 * Projects model — the project catalog and self-service membership
 * (REPOSITORY layer).
 *
 * The rows behind the "project name" picker (every open project, with how much
 * the reader works on it) and the membership writes used when someone joins a
 * project or is given one of its tasks. The ranking and the rules live in
 * `@/services/projects/catalog` and `@/services/projects/membership`.
 *
 * Model-layer rules: no HTTP, one function per query, named after the data.
 */

/**
 * Every project that is still open, with the reader's own use of it:
 *  - `is_member`     — the reader is on the project;
 *  - `task_count`    — tasks the reader created or holds in it;
 *  - `recent_count`  — of those, the ones touched in the last 30 days;
 *  - `last_activity` — the latest of those touches.
 */
export function selectProjectCatalogForUser(userCid) {
  return db.execute({
    sql: `SELECT p.id, p.name, p.status,
                 EXISTS (
                   SELECT 1 FROM project_members m
                    WHERE m.project_id = p.id::text AND m.user_cid = ?
                 ) AS is_member,
                 COUNT(t.id) AS task_count,
                 COUNT(t.id) FILTER (
                   WHERE COALESCE(t.updated_at, t.created_at) >= NOW() - INTERVAL '30 days'
                 ) AS recent_count,
                 MAX(COALESCE(t.updated_at, t.created_at)) AS last_activity
            FROM v2_projects p
            LEFT JOIN tasks t
              ON t.project_id = p.id::text
             AND (t.user_id = ? OR t.assigned_to = ?)
           WHERE COALESCE(p.status, '') NOT IN ('Archived', 'Closed')
           GROUP BY p.id, p.name, p.status`,
    args: [userCid, userCid, userCid],
  });
}

/** One project's id, name and status (open or not), or no row. */
export function selectProjectForJoin(projectId) {
  return db.execute({
    sql: "SELECT id, name, status, owner_id FROM v2_projects WHERE id::text = ?",
    args: [String(projectId)],
  });
}

/**
 * Add a person to a project with `role`, leaving an existing membership (and
 * its role, e.g. lead) untouched. Returns the inserted row, none when the person
 * was already on the project.
 */
export function insertProjectMemberIfMissing(projectId, userCid, role = "member") {
  return db.execute({
    sql: `INSERT INTO project_members (project_id, user_cid, role)
          VALUES (?, ?, ?)
          ON CONFLICT (project_id, user_cid) DO NOTHING
          RETURNING id`,
    args: [String(projectId), String(userCid), role],
  });
}

/** cid → name for a set of people (e.g. who created a set of projects). */
export function selectContactNamesByCids(cids) {
  const list = [...new Set((cids || []).filter(Boolean).map(String))];
  if (list.length === 0) return Promise.resolve({ rows: [] });
  return db.execute({
    sql: `SELECT cid, name FROM contacts WHERE cid IN (${list.map(() => "?").join(", ")})`,
    args: list,
  });
}
