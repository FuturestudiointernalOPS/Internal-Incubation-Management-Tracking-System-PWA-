"use client";

import { MessageSquare, Plus } from "lucide-react";

/**
 * The row's footer actions: add a resource, open the comments thread, add a
 * sub-task.
 */
export default function TaskRowActions({
  task,
  isSub,
  readOnly,
  setAddResourceTaskId,
  toggleComments,
  openSubTask,
  t,
}) {
  return (
    <div className="tk-acts">
      {!readOnly && (
        <button
          type="button"
          className="tk-act"
          onClick={() => setAddResourceTaskId(task.id)}
        >
          <Plus aria-hidden="true" /> {t("staff.weekly.card.resource")}
        </button>
      )}
      <button
        type="button"
        className="tk-act"
        onClick={() => toggleComments(task.id)}
      >
        <MessageSquare aria-hidden="true" />
        {t("staff.weekly.card.comments")}
        {task.commentCount > 0 ? ` (${task.commentCount})` : ""}
      </button>
      {!readOnly && !isSub && (
        <button
          type="button"
          className="tk-act"
          onClick={() =>
            openSubTask(task.id, task.project_id, task.category, task.title)
          }
        >
          <Plus aria-hidden="true" /> {t("staff.weekly.card.subtask")}
        </button>
      )}
    </div>
  );
}
