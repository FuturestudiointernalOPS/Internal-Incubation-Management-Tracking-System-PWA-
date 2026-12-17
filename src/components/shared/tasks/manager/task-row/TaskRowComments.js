"use client";

import AppModal from "@/components/ui/AppModal";

/**
 * The comments thread shown under one task, with its inline composer.
 *
 * `TaskRow` decides when it is mounted (`openComments === task.id`).
 */
export default function TaskRowComments({
  task,
  readOnly,
  loadingComments,
  commentsByTask,
  newComment,
  setNewComment,
  postComment,
  postingComment,
  onClose,
  t,
}) {
  const comments = commentsByTask[task.id] || [];
  return (
    <AppModal
      isOpen
      onClose={onClose}
      title={`${t("staff.weekly.card.comments")} · ${task.title}`}
      size="md"
    >
    <div className="tk-panel">
      {loadingComments ? (
        <p className="tk-empty">{t("common.loading")}</p>
      ) : comments.length === 0 ? (
        <p className="tk-empty">{t("staff.weekly.card.noComments")}</p>
      ) : (
        <ul className="tk-comments">
          {comments.map((comment) => (
            <li key={comment.id}>
              <b>{comment.sender_name || comment.sender_id}</b>
              <span>{comment.body}</span>
            </li>
          ))}
        </ul>
      )}
      {!readOnly && (
        <div className="tk-composer">
          <input
            type="text"
            value={newComment}
            onChange={(event) => setNewComment(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") postComment(task.id);
            }}
            placeholder={t("staff.weekly.card.writeComment")}
            aria-label={t("staff.weekly.card.writeComment")}
            className="tk-input"
          />
          <button
            type="button"
            className="stf-btn sm pr"
            onClick={() => postComment(task.id)}
            disabled={!newComment.trim() || postingComment}
          >
            {t("common.send")}
          </button>
        </div>
      )}
    </div>
    </AppModal>
  );
}
