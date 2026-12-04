/**
 * Projects service — self-service membership.
 *
 *  - joinProject: a person picks an existing project in the "new project" form
 *    instead of creating a duplicate, and becomes a member of it;
 *  - allowProjectTaskAssignment: who may give a project task to someone else,
 *    and the assignee joining the project so they can open it.
 *
 * Decisions only — reads and writes go through `@/models/**`.
 */

import {
  selectProjectForJoin,
  insertProjectMemberIfMissing,
} from "@/models/projects";
import { isProjectMember } from "@/models/authorization/accessQueries";

const CLOSED_STATUSES = new Set(["Archived", "Closed"]);

/**
 * Add the caller to an existing, still open project.
 *
 * @returns {Promise<{status: number, body: object}>}
 */
export async function joinProject({ projectId, userCid }) {
  if (!projectId) {
    return { status: 400, body: { success: false, error: "errors.projectRequired" } };
  }
  const { rows } = await selectProjectForJoin(projectId);
  const project = rows[0];
  if (!project) {
    return { status: 404, body: { success: false, error: "errors.notFound" } };
  }
  if (CLOSED_STATUSES.has(project.status)) {
    return { status: 400, body: { success: false, error: "errors.projectClosed" } };
  }
  const inserted = await insertProjectMemberIfMissing(project.id, userCid, "member");
  return {
    status: 200,
    body: {
      success: true,
      project_id: String(project.id),
      name: project.name,
      already_member: (inserted.rows || []).length === 0,
    },
  };
}

/**
 * May `assignerCid` give a task of `projectId` to `assigneeCid`?
 *
 * On a project, the project itself is the shared context: a member of the
 * project (or its owner, or a holder of `tasks.moderate`) may assign one of its
 * tasks to any staff, and the assignee is added to the project so the task and
 * the project are visible to them. Off a project the caller keeps its own rule.
 *
 * @returns {Promise<{allowed: boolean, joined?: boolean}>}
 */
export async function allowProjectTaskAssignment({
  projectId,
  assignerCid,
  assigneeCid,
  canModerate = false,
}) {
  if (!projectId || !assigneeCid) return { allowed: true, joined: false };

  let allowed = Boolean(canModerate);
  if (!allowed && assignerCid) {
    const { rows } = await selectProjectForJoin(projectId);
    const project = rows[0];
    allowed =
      Boolean(project) &&
      (String(project.owner_id || "") === String(assignerCid) ||
        (await isProjectMember(String(projectId), String(assignerCid))));
  }
  if (!allowed) return { allowed: false };

  const inserted = await insertProjectMemberIfMissing(projectId, assigneeCid, "member");
  return { allowed: true, joined: (inserted.rows || []).length > 0 };
}
