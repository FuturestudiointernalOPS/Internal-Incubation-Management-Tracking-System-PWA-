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

/** `, <assigner cid> AS assigned_by_cid, <assigner name> AS assigned_by_name` */
export function assignedBySelect(alias = "tasks") {
  const latestAccepted = `FROM task_assignments ta
        WHERE ta.task_id = ${alias}.id
          AND ta.assignee_id = ${alias}.assigned_to
          AND ta.status = 'accepted'
        ORDER BY ta.id DESC LIMIT 1`;
  return `,
      (SELECT ta.assigner_id ${latestAccepted}) AS assigned_by_cid,
      (SELECT c_ab.name FROM contacts c_ab
        WHERE c_ab.cid = (SELECT ta.assigner_id ${latestAccepted})) AS assigned_by_name`;
}
