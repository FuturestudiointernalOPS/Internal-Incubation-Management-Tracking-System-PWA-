"use client";

import {
  CheckCircle2,
  ChevronDown,
  ListTodo,
  Shield,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  activeBlockers,
  formatDue,
  taskGroupLabel,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

const STATUS_KEYS = {
  pending: "status.pending",
  in_progress: "status.inProgress",
  blocked: "status.blocked",
  completed: "status.completed",
  carried_over: "status.carriedOver",
  archived: "status.archived",
};

const STATUS_TONE = {
  pending: "",
  in_progress: "b",
  blocked: "r",
  completed: "g",
  carried_over: "w",
};

const STATUS_OPTIONS = [
  "pending",
  "in_progress",
  "blocked",
  "carried_over",
  "completed",
];

const PRIORITY_TONE = {
  critical: "r",
  high: "w",
};

/**
 * The week's tasks, once, for both working views.
 *
 * The stand-up and the retro are the same list read differently: the stand-up
 * shows it (and opens the editor), the retro makes it actionable. The component
 * therefore takes the actions it should offer as props — when a handler is
 * absent, that affordance is simply not rendered.
 */
export default function WeeklyTaskList({
  tasks,
  projects = [],
  mode = "standup",
  lang = "en",
  expanded = {},
  onToggleExpand,
  onOpenTask,
  onToggleTask,
  onToggleSubtask,
  onChangeStatus,
  onAddBlocker,
  updatingTasks = {},
}) {
  const { t } = useI18n();
  const retro = mode === "retro";

  if (!tasks || tasks.length === 0) return null;

  const statusLabel = (status) => t(STATUS_KEYS[status] || "status.pending");
  const isDone = (task) => task.status === "completed";
  const isUpdating = (task) => Boolean(updatingTasks[task.id]);

  const statusPill = (task) => (
    <span
      className={`stf-tag ${STATUS_TONE[task.status] || ""}`}
      title={statusLabel(task.status)}
    >
      {statusLabel(task.status)}
    </span>
  );

  const blockerChip = (task) => {
    const count = activeBlockers(task).length;
    if (retro && onAddBlocker) {
      return (
        <button
          type="button"
          className={`wk-blocker-btn ${count > 0 ? "on" : ""}`}
          onClick={() => onAddBlocker(task)}
          title={t("staff.weekly.tasks.manageBlockers")}
        >
          <Shield size={12} aria-hidden="true" />
          {count > 0 ? count : null}
        </button>
      );
    }
    if (count === 0) return null;
    return (
      <span className="wk-blocker-count" title={t("staff.weekly.tasks.blockersCount", { count })}>
        <Shield size={12} aria-hidden="true" />
        {count}
      </span>
    );
  };

  const completionControl = (task) => {
    if (!retro || !onToggleTask) {
      return (
        <span
          className={`wk-dot ${STATUS_TONE[task.status] || ""}`}
          aria-hidden="true"
        />
      );
    }
    return (
      <button
        type="button"
        className={`wk-check ${isDone(task) ? "on" : ""}`}
        onClick={() => onToggleTask(task)}
        disabled={isUpdating(task)}
        aria-pressed={isDone(task)}
        aria-label={t(
          isDone(task)
            ? "staff.weekly.tasks.markActive"
            : "staff.weekly.tasks.markComplete",
        )}
      >
        {isDone(task) ? <CheckCircle2 size={14} aria-hidden="true" /> : null}
      </button>
    );
  };

  const subTaskControl = (subtask) => {
    if (!retro || !onToggleSubtask) {
      return (
        <span
          className={`wk-dot sm ${STATUS_TONE[subtask.status] || ""}`}
          aria-hidden="true"
        />
      );
    }
    const done = subtask.status === "completed";
    return (
      <button
        type="button"
        className={`wk-check sm ${done ? "on" : ""}`}
        onClick={() => onToggleSubtask(subtask)}
        disabled={isUpdating(subtask)}
        aria-pressed={done}
        aria-label={t(
          done
            ? "staff.weekly.tasks.markActive"
            : "staff.weekly.tasks.markComplete",
        )}
      >
        {done ? <CheckCircle2 size={12} aria-hidden="true" /> : null}
      </button>
    );
  };

  return (
    <div className="wk-task-list">
      {tasks.map((task) => {
        const subtasks = task.subtasks || [];
        const doneSubtasks = subtasks.filter(isDone).length;
        const group = taskGroupLabel(task, projects);
        const due = formatDue(task.end_date || task.due_date, lang);
        const open = Boolean(expanded[task.id]);
        const hasBlockers = activeBlockers(task).length > 0;

        return (
          <div className="wk-task-group" key={task.id}>
            <div className={`wk-task ${isDone(task) ? "done" : ""}`}>
              {completionControl(task)}
              <div className="wk-task-main">
                <div className="wk-task-title-row">
                  <button
                    type="button"
                    className="wk-task-title"
                    onClick={() => onOpenTask?.(task)}
                  >
                    {task.title}
                  </button>
                  {statusPill(task)}
                  {PRIORITY_TONE[task.priority] ? (
                    <span className={`stf-tag ${PRIORITY_TONE[task.priority]}`}>
                      {t(`common.taskEditor.priority.${task.priority}`)}
                    </span>
                  ) : null}
                </div>
                <div className="wk-task-meta">
                  {group ? <span>{group}</span> : null}
                  {due ? (
                    <span>
                      {t("time.due")} {due}
                    </span>
                  ) : null}
                  {blockerChip(task)}
                </div>
                {retro && hasBlockers && !isDone(task) ? (
                  <p className="wk-task-warning">
                    {t("staff.weekly.retro.blockerPrevention")}
                  </p>
                ) : null}
              </div>
              <div className="wk-task-end">
                {retro && onChangeStatus ? (
                  <select
                    className="wk-status-select"
                    value={task.status || "pending"}
                    onChange={(event) => onChangeStatus(task, event)}
                    disabled={isUpdating(task)}
                    aria-label={t("staff.weekly.retro.statusLabel")}
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {statusLabel(status)}
                      </option>
                    ))}
                  </select>
                ) : null}
                {subtasks.length > 0 ? (
                  <button
                    type="button"
                    className="wk-expand"
                    onClick={() => onToggleExpand?.(task)}
                    aria-expanded={open}
                  >
                    <ListTodo size={12} aria-hidden="true" />
                    {doneSubtasks}/{subtasks.length}
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      className={open ? "flip" : ""}
                    />
                  </button>
                ) : null}
              </div>
            </div>

            {subtasks.length > 0 && open ? (
              <div className="wk-subtasks">
                {subtasks.map((subtask) => (
                  <div
                    className={`wk-subtask ${isDone(subtask) ? "done" : ""}`}
                    key={subtask.id}
                  >
                    {subTaskControl(subtask)}
                    <button
                      type="button"
                      className="wk-subtask-title"
                      onClick={() => onOpenTask?.(subtask)}
                    >
                      {subtask.title}
                    </button>
                    {statusPill(subtask)}
                    {blockerChip(subtask)}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
