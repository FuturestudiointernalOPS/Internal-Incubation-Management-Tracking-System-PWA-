/**
 * Tasks model — "assigned by": who gave a task to its current holder.
 *
 * Two SELECT columns, appended to a task read, taken from the immutable
 * assignment trail: the latest ACCEPTED assignment of the task to its current
 * `assigned_to`. A task nobody handed over (self-made, self-assigned) gets
 * nulls. `alias` is the task table's name or alias in the host query.
 *
 * Model-layer rules: data access only, no decisions.
 */

function latestAcceptedFrom(alias) {
  return `FROM task_assignments ta
        WHERE ta.task_id = ${alias}.id
          AND ta.assignee_id = ${alias}.assigned_to
          AND ta.status = 'accepted'
        ORDER BY ta.id DESC LIMIT 1`;
}

/**
 * An SQL expression (no alias) naming who handed the task to its holder: the
 * latest accepted assigner, or else the creator when the creator is not the
 * holder (a task given directly). NULL for a self-made task.
 */
export function assignedByNameExpr(alias = "tasks") {
  return `COALESCE(
      (SELECT c_ab.name FROM contacts c_ab
        WHERE c_ab.cid = (SELECT ta.assigner_id ${latestAcceptedFrom(alias)})),
      CASE WHEN ${alias}.user_id IS DISTINCT FROM ${alias}.assigned_to THEN ${alias}.user_name END)`;
}

/** An SQL expression (no alias): the task's project name, or NULL. */
export function projectNameExpr(alias = "tasks") {
  return `(SELECT p_ab.name FROM v2_projects p_ab WHERE p_ab.id::text = ${alias}.project_id)`;
}

/** `, <assigner cid> AS assigned_by_cid, <assigner name> AS assigned_by_name` */
export function assignedBySelect(alias = "tasks") {
  return `,
      (SELECT ta.assigner_id ${latestAcceptedFrom(alias)}) AS assigned_by_cid,
      (SELECT c_ab.name FROM contacts c_ab
        WHERE c_ab.cid = (SELECT ta.assigner_id ${latestAcceptedFrom(alias)})) AS assigned_by_name`;
}
