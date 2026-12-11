"use client";

import { useEffect, useRef, useState } from "react";
import {
  Archive,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit3,
  Layers,
  MessageSquare,
  MoreHorizontal,
  Paperclip,
  Plus,
  Shield,
  Trash2,
  User,
} from "lucide-react";
import { STATUS_OPTIONS } from "./constants";
import TaskRowComments from "./task-row/TaskRowComments";
import TaskRowResourceForm from "./task-row/TaskRowResourceForm";
import TaskRowResources from "./task-row/TaskRowResources";

const STATUS_TONE = {
  pending: "",
  in_progress: "b",
  blocked: "r",
  completed: "g",
  carried_over: "w",
};

const PRIORITY_TONE = { critical: "r", high: "w", low: "" };

const isDone = (task) => task.status === "completed";
const activeBlockerCount = (task) =>
  (task.blockers || []).filter((blocker) => blocker.status === "active").length;

/**
 * One task of the stand-up board, as a card.
 *
 * One calm line (check, number, title, status, a "more" menu) with the rest
 * tucked away: the small facts sit under the title as tags, and a click on the
 * card opens its sub-tasks, resources, comments and the add buttons. It is
 * used only by the stand-up; the other boards keep the dense `TaskRow`.
 *
 * Every value and handler is the manager's: this card presents one task and the
 * actions a person can take on it, it owns no task state of its own.
 */
export default function StandupTaskCard(props) {
  const {
    task,
    number,
    readOnly,
    projects = [],
    updatingTasks = {},
    effectiveWeekInfo,
    updateStatus,
    moveTask,
    openSubTask,
    openComments,
    commentsByTask,
    loadingComments,
    newComment,
    setNewComment,
    postComment,
    postingComment,
    toggleComments,
    addResourceTaskId,
    setAddResourceTaskId,
    resourceForm,
    setResourceForm,
    resourceFile,
    setResourceFile,
    resourceAdding,
    handleSaveResource,
    handleDeleteResource,
    setBlockerModal,
    setEditTaskModal,
    setEditForm,
    setConfirmAction,
    onTasksChange,
    notify,
    t,
  } = props;

  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  // The menu closes on any click outside it.
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  const subtasks = task.subtasks || [];
  const doneSubtasks = subtasks.filter(isDone).length;
  const blockers = activeBlockerCount(task);
  const isUpdating = Boolean(updatingTasks[task.id]);
  const project = task.project_id
    ? projects.find((entry) => String(entry.id) === String(task.project_id))?.name
    : null;
  const group = project || task.category || "";
  const due = task.end_date
    ? new Date(task.end_date).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "2-digit",
      })
    : "";
  const isPastWeek =
    effectiveWeekInfo &&
    (task.created_week !== effectiveWeekInfo.week ||
      task.created_year !== effectiveWeekInfo.year);

  const changeStatus = async (taskId, nextStatus) => {
    const result = await updateStatus(taskId, nextStatus);
    if (result?.blocked) {
      notify("error", t("staff.opReport.blockerActive"));
    } else if (result?.error) {
      notify("error", t(result.error));
    }
  };

  const request = async (url, options, failure) => {
    try {
      const response = await fetch(url, options);
      const data = await response.json();
      if (data.success) {
        if (onTasksChange) onTasksChange();
      } else {
        notify("error", (data.error && t(data.error)) || failure);
      }
    } catch {
      notify("error", failure);
    }
  };

  const archive = () =>
    setConfirmAction({
      message: t("staff.weekly.card.archiveConfirm", { title: task.title }),
      onConfirm: () =>
        request(
          "/api/tasks",
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: task.id, status: "archived" }),
          },
          "Failed to archive task.",
        ),
    });

  const remove = () =>
    setConfirmAction({
      message: t("staff.weekly.card.deleteConfirm", { title: task.title }),
      onConfirm: () =>
        request(
          `/api/tasks?id=${task.id}`,
          { method: "DELETE" },
          "Cannot delete this task. It may be locked (older than 12 hours).",
        ),
    });

  const duplicate = () =>
    request(
      "/api/tasks/duplicate",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ task_id: task.id }),
      },
      "Failed to duplicate task.",
    );

  const edit = () => {
    setEditForm({
      name: task.title,
      description: task.description || "",
      project_id: task.project_id || "",
      category: task.category || "",
      start_date: task.start_date || "",
      due_date: task.end_date || "",
      status: task.status || "in_progress",
      assigned_to: task.assigned_to || "",
      priority: task.priority || "medium",
      link: task.link || "",
    });
    setEditTaskModal(task);
  };

  const pick = (action) => () => {
    setMenuOpen(false);
    action();
  };

  const toggleOpen = () => setOpen((previous) => !previous);
  const stop = (event) => event.stopPropagation();

  return (
    <div className={`wk-card ${open ? "open" : ""}`}>
      {/* The line is clickable for the mouse; the title is the real button, so
          the keyboard opens the card too (its click bubbles to the line). */}
      <div className="wk-card-line" onClick={toggleOpen}>
        <button
          type="button"
          className={`wk-check ${isDone(task) ? "on" : ""}`}
          disabled={isUpdating || readOnly}
          aria-pressed={isDone(task)}
          aria-label={t(
            isDone(task)
              ? "staff.weekly.tasks.markActive"
              : "staff.weekly.tasks.markComplete",
          )}
          onClick={(event) => {
            stop(event);
            changeStatus(task.id, isDone(task) ? "in_progress" : "completed");
          }}
        >
          {isDone(task) ? <CheckCircle2 size={14} aria-hidden="true" /> : null}
        </button>

        {number !== null && number !== undefined ? (
          <span className="wk-card-num">{number}</span>
        ) : null}

        <div className="wk-card-main">
          <button
            type="button"
            className={`wk-card-title ${isDone(task) ? "done" : ""}`}
            aria-expanded={open}
          >
            {task.title}
          </button>
          <div className="wk-card-tags">
            {PRIORITY_TONE[task.priority] !== undefined && task.priority !== "medium" ? (
              <span className={`stf-tag ${PRIORITY_TONE[task.priority]}`}>
                {t(`common.taskEditor.priority.${task.priority}`)}
              </span>
            ) : null}
            {group ? (
              <span className="wk-tag">
                <Layers size={11} aria-hidden="true" />
                {group}
              </span>
            ) : null}
            {task.assignee_name ? (
              <span className="wk-tag" title={t("staff.weekly.card.assignedTo")}>
                <User size={11} aria-hidden="true" />
                {task.assignee_name}
              </span>
            ) : null}
            {due ? (
              <span className="wk-tag">
                <Calendar size={11} aria-hidden="true" />
                {due}
              </span>
            ) : null}
            {subtasks.length > 0 ? (
              <span className="wk-tag sub">
                {t("staff.weekly.card.subtasksCount", {
                  done: doneSubtasks,
                  total: subtasks.length,
                })}
              </span>
            ) : null}
            {blockers > 0 ? (
              <span className="wk-tag bad">
                <Shield size={11} aria-hidden="true" />
                {t("staff.weekly.card.blockersCount", { count: blockers })}
              </span>
            ) : null}
            {task.commentCount > 0 ? (
              <span className="wk-tag">
                <MessageSquare size={11} aria-hidden="true" />
                {task.commentCount}
              </span>
            ) : null}
          </div>
        </div>

        <select
          className={`wk-status-pill ${STATUS_TONE[task.status] || ""}`}
          value={task.status || "pending"}
          disabled={readOnly}
          aria-label={t("staff.weekly.retro.statusLabel")}
          onClick={stop}
          onChange={(event) => changeStatus(task.id, event.target.value)}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {!readOnly ? (
          <div className="wk-card-menu-wrap" ref={menuRef} onClick={stop}>
            <button
              type="button"
              className="wk-icon-btn"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label={t("staff.weekly.card.more")}
              onClick={() => setMenuOpen((previous) => !previous)}
            >
              <MoreHorizontal size={17} aria-hidden="true" />
            </button>
            {menuOpen ? (
              <div className="wk-card-menu" role="menu">
                <button type="button" role="menuitem" onClick={pick(edit)}>
                  <Edit3 size={14} aria-hidden="true" />
                  {t("common.edit")}
                </button>
                <button type="button" role="menuitem" onClick={pick(duplicate)}>
                  <Copy size={14} aria-hidden="true" />
                  {t("staff.weekly.card.duplicate")}
                </button>
                <button type="button" role="menuitem" onClick={pick(() => moveTask(task.id, "up"))}>
                  <ChevronUp size={14} aria-hidden="true" />
                  {t("staff.weekly.card.moveUp")}
                </button>
                <button type="button" role="menuitem" onClick={pick(() => moveTask(task.id, "down"))}>
                  <ChevronDown size={14} aria-hidden="true" />
                  {t("staff.weekly.card.moveDown")}
                </button>
                <hr />
                <button type="button" role="menuitem" onClick={pick(archive)}>
                  <Archive size={14} aria-hidden="true" />
                  {t("staff.weekly.card.archive")}
                </button>
                {!isPastWeek ? (
                  <button type="button" role="menuitem" className="danger" onClick={pick(remove)}>
                    <Trash2 size={14} aria-hidden="true" />
                    {t("common.delete")}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {open ? (
        <div className="wk-card-detail">
          {task.description ? (
            <p className="wk-card-desc">{task.description}</p>
          ) : null}

          {subtasks.length > 0 ? (
            <>
              <p className="wk-eyebrow">{t("staff.weekly.card.subtasksTitle")}</p>
              {subtasks.map((subtask) => (
                <div className="wk-card-sub" key={subtask.id}>
                  <button
                    type="button"
                    className={`wk-check sm ${isDone(subtask) ? "on" : ""}`}
                    disabled={Boolean(updatingTasks[subtask.id]) || readOnly}
                    aria-pressed={isDone(subtask)}
                    aria-label={t(
                      isDone(subtask)
                        ? "staff.weekly.tasks.markActive"
                        : "staff.weekly.tasks.markComplete",
                    )}
                    onClick={() =>
                      changeStatus(subtask.id, isDone(subtask) ? "in_progress" : "completed")
                    }
                  >
                    {isDone(subtask) ? <CheckCircle2 size={12} aria-hidden="true" /> : null}
                  </button>
                  <span className={isDone(subtask) ? "wk-done-text" : ""}>{subtask.title}</span>
                </div>
              ))}
            </>
          ) : null}

          {task.resources && task.resources.length > 0 ? (
            <>
              <p className="wk-eyebrow">{t("staff.weekly.card.resourcesTitle")}</p>
              <TaskRowResources
                task={task}
                isSub={false}
                notify={notify}
                readOnly={readOnly}
                handleDeleteResource={handleDeleteResource}
              />
            </>
          ) : null}

          {addResourceTaskId === task.id ? (
            <TaskRowResourceForm
              task={task}
              isSub={false}
              resourceForm={resourceForm}
              setResourceForm={setResourceForm}
              resourceFile={resourceFile}
              setResourceFile={setResourceFile}
              resourceAdding={resourceAdding}
              handleSaveResource={handleSaveResource}
              setAddResourceTaskId={setAddResourceTaskId}
            />
          ) : null}

          <div className="wk-card-acts">
            {!readOnly ? (
              <button
                type="button"
                className="wk-act"
                onClick={() =>
                  openSubTask(task.id, task.project_id, task.category, task.title)
                }
              >
                <Plus size={13} aria-hidden="true" />
                {t("staff.weekly.card.subtask")}
              </button>
            ) : null}
            {!readOnly ? (
              <button
                type="button"
                className="wk-act"
                onClick={() => setAddResourceTaskId(task.id)}
              >
                <Paperclip size={13} aria-hidden="true" />
                {t("staff.weekly.card.resource")}
              </button>
            ) : null}
            <button
              type="button"
              className="wk-act"
              onClick={() => toggleComments(task.id)}
            >
              <MessageSquare size={13} aria-hidden="true" />
              {t("staff.weekly.card.comments")}
              {task.commentCount > 0 ? ` (${task.commentCount})` : ""}
            </button>
            <button
              type="button"
              className={`wk-act ${blockers > 0 ? "bad" : ""}`}
              onClick={() => setBlockerModal({ taskId: task.id, taskTitle: task.title })}
            >
              <Shield size={13} aria-hidden="true" />
              {t("staff.weekly.card.blockers")}
            </button>
          </div>

          {openComments === task.id ? (
            <TaskRowComments
              task={task}
              isSub={false}
              readOnly={readOnly}
              loadingComments={loadingComments}
              commentsByTask={commentsByTask}
              newComment={newComment}
              setNewComment={setNewComment}
              postComment={postComment}
              postingComment={postingComment}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
