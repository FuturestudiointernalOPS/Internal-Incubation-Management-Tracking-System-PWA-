"use client";

import { useState } from "react";
import { AlertCircle, Check, Loader2, X } from "lucide-react";
import {
  getCurrentWeekEarliestStart,
  getWeekNumber,
} from "@/lib/constants";
import { PRIORITY_CONFIG, PRIORITY_OPTIONS, STATUS_OPTIONS, cn } from "./constants";

const STATUS_LABEL_KEYS = {
  pending: "status.pending",
  in_progress: "status.inProgress",
  blocked: "status.blocked",
  carried_over: "status.carriedOver",
  completed: "status.completed",
};

const PRIORITY_LABEL_KEYS = {
  critical: "common.taskEditor.priority.critical",
  high: "common.taskEditor.priority.high",
  medium: "common.taskEditor.priority.medium",
  low: "common.taskEditor.priority.low",
};

const activeBlockersOf = (task) =>
  (task?.blockers || []).filter(
    (blocker) => String(blocker.status || "").toLowerCase() === "active",
  );

const formatDay = (value) => {
  if (!value) return "";
  try {
    return new Date(value).toLocaleDateString();
  } catch {
    return String(value);
  }
};

/**
 * The task editor — a side panel on a wide screen, the whole screen on a phone.
 *
 * It edits a working copy of the task, so closing without saving changes
 * nothing. The fields are grouped by what a person is deciding: what the task
 * is, how far it has got, and who it belongs to. The advanced half (project,
 * assignee, link and metadata) is folded away until it is wanted.
 */
export default function EditTaskModal({
  editTaskModal,
  editForm,
  setEditForm,
  onClose,
  projectMembers = [],
  projects = [],
  mode,
  uid,
  validateTaskDates,
  onTasksChange,
  notify,
  t,
}) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [now] = useState(() => new Date());

  if (!editTaskModal) return null;

  const currentWeek = getWeekNumber(now);
  const currentYear = now.getFullYear();
  const isCurrentWeekTask =
    Number(editTaskModal.created_week) === currentWeek &&
    Number(editTaskModal.created_year) === currentYear;
  const earliestStart = isCurrentWeekTask
    ? getCurrentWeekEarliestStart(now)
    : "";

  const close = () => {
    setError("");
    onClose();
  };

  const projectOptions = (() => {
    const list = Array.isArray(projects) ? [...projects] : [];
    if (
      editForm?.project_id &&
      !list.some((project) => String(project.id) === String(editForm.project_id))
    ) {
      list.unshift({
        id: editForm.project_id,
        name: editTaskModal.project_name || String(editForm.project_id),
      });
    }
    return list;
  })();

  const update = (patch) =>
    setEditForm((previousForm) => ({ ...previousForm, ...patch }));

  const blockers = activeBlockersOf(editTaskModal);
  const subtasks = editTaskModal.subtasks || [];
  const completedSubtasks = subtasks.filter(
    (subtask) => subtask.status === "completed",
  ).length;

  const save = async () => {
    const name = (editForm.name || "").trim();
    if (!name) {
      setError(t("common.taskEditor.nameRequired"));
      return;
    }
    const dateError = validateTaskDates
      ? validateTaskDates(editForm.start_date, editForm.due_date)
      : null;
    if (dateError) {
      setError(t("common.taskEditor.dateOrder"));
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        id: editTaskModal.id,
        title: name,
        description: editForm.description || null,
        start_date: editForm.start_date || null,
        end_date: editForm.due_date || null,
        assigned_to: editForm.assigned_to || null,
        priority: editForm.priority || "medium",
        link: editForm.link || null,
        user_id: uid,
      };
      // Only the fields that actually moved are sent, so an unchanged status
      // can never be re-submitted (and refused) because of an old blocker.
      if (
        String(editForm.project_id || "") !==
        String(editTaskModal.project_id || "")
      ) {
        payload.project_id = editForm.project_id || null;
      }
      if (editForm.status && editForm.status !== editTaskModal.status) {
        payload.status = editForm.status;
      }

      const response = await fetch("/api/tasks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (data.success) {
        close();
        if (onTasksChange) onTasksChange();
      } else {
        const message = data.error
          ? t(data.error)
          : t("common.taskEditor.saveFailed");
        setError(message);
        notify?.("error", message);
      }
    } catch (failure) {
      console.error(failure);
      setError(t("common.taskEditor.networkError"));
      notify?.("error", t("common.taskEditor.networkError"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[600] bg-black/50 backdrop-blur-sm md:flex md:justify-end"
      onClick={close}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-editor-title"
        className="flex h-full w-full flex-col bg-[var(--surface-1)] md:max-w-xl md:border-l md:border-[var(--border-primary)] md:shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="wk-editor-head">
          <div>
            <p className="wk-eyebrow">{t("common.taskEditor.eyebrow")}</p>
            <h2 id="task-editor-title" className="wk-editor-title">
              {t("common.taskEditor.title")}
            </h2>
          </div>
          <button
            type="button"
            className="wk-icon-btn"
            onClick={close}
            aria-label={t("common.close")}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="wk-editor-body">
          <section className="wk-editor-section">
            <h3 className="wk-editor-section-title">
              {t("common.taskEditor.sections.definition")}
            </h3>
            <label className="wk-field">
              <span className="wk-field-label">
                {t("common.taskEditor.fields.name")}
              </span>
              <input
                type="text"
                value={editForm.name}
                onChange={(event) => update({ name: event.target.value })}
                placeholder={t("common.taskEditor.fields.namePlaceholder")}
                aria-invalid={!editForm.name.trim()}
                className="wk-input"
                autoFocus
              />
            </label>
            <label className="wk-field">
              <span className="wk-field-label">
                {t("common.taskEditor.fields.description")}
              </span>
              <textarea
                value={editForm.description}
                onChange={(event) =>
                  update({ description: event.target.value })
                }
                placeholder={t(
                  "common.taskEditor.fields.descriptionPlaceholder",
                )}
                rows={3}
                className="wk-input wk-textarea"
              />
            </label>
            <label className="wk-field">
              <span className="wk-field-label">
                {t("common.taskEditor.fields.priority")}
              </span>
              <select
                value={editForm.priority || "medium"}
                onChange={(event) => update({ priority: event.target.value })}
                className={cn(
                  "wk-input",
                  PRIORITY_CONFIG[editForm.priority || "medium"]?.color,
                )}
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {t(
                      PRIORITY_LABEL_KEYS[option.value] ||
                        "common.taskEditor.priority.medium",
                    )}
                  </option>
                ))}
              </select>
            </label>
            <div className="wk-editor-grid">
              <label className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.startDate")}
                </span>
                <input
                  type="date"
                  value={editForm.start_date}
                  onChange={(event) =>
                    update({ start_date: event.target.value })
                  }
                  min={earliestStart || undefined}
                  className="wk-input"
                />
              </label>
              <label className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.dueDate")}
                </span>
                <input
                  type="date"
                  value={editForm.due_date}
                  min={editForm.start_date || earliestStart || undefined}
                  onChange={(event) =>
                    update({ due_date: event.target.value })
                  }
                  className="wk-input"
                />
              </label>
            </div>
          </section>

          <section className="wk-editor-section">
            <h3 className="wk-editor-section-title">
              {t("common.taskEditor.sections.progress")}
            </h3>
            <div className="wk-editor-grid">
              <label className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.status")}
                </span>
                <select
                  value={editForm.status || "in_progress"}
                  onChange={(event) => update({ status: event.target.value })}
                  className="wk-input"
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {t(
                        STATUS_LABEL_KEYS[option.value] || "status.pending",
                      )}
                    </option>
                  ))}
                </select>
              </label>
              <div className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.subtasks")}
                </span>
                <span className="wk-field-value">
                  {subtasks.length > 0
                    ? `${completedSubtasks}/${subtasks.length}`
                    : t("common.taskEditor.fields.noSubtasks")}
                </span>
              </div>
              <div className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.blockers")}
                </span>
                <span
                  className={`wk-field-value ${blockers.length > 0 ? "bad" : ""}`}
                >
                  {blockers.length > 0
                    ? blockers.length
                    : t("common.taskEditor.fields.noBlockers")}
                </span>
              </div>
            </div>
            {blockers.length > 0 ? (
              <p className="wk-task-warning">
                {t("common.taskEditor.blockerWarning", {
                  count: blockers.length,
                })}
              </p>
            ) : null}
          </section>

          <details
            className="wk-editor-section wk-editor-details"
            key={editTaskModal.id}
          >
            <summary className="wk-editor-section-title">
              {t("common.taskEditor.sections.context")}
            </summary>
            <label className="wk-field">
              <span className="wk-field-label">
                {t("common.taskEditor.fields.project")}
              </span>
              <select
                value={editForm.project_id || ""}
                onChange={(event) =>
                  update({ project_id: event.target.value })
                }
                className="wk-input"
              >
                <option value="">{t("common.taskEditor.fields.none")}</option>
                {projectOptions.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>

            {mode === "project" && projectMembers.length > 0 ? (
              <label className="wk-field">
                <span className="wk-field-label">
                  {t("common.taskEditor.fields.assignee")}
                </span>
                <select
                  value={editForm.assigned_to || ""}
                  onChange={(event) =>
                    update({ assigned_to: event.target.value })
                  }
                  className="wk-input"
                >
                  <option value="">{t("common.taskEditor.fields.self")}</option>
                  {projectMembers.map((member) => (
                    <option
                      key={member.member_id || member.user_cid}
                      value={member.member_id || member.user_cid}
                    >
                      {member.name || member.member_id}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className="wk-field">
              <span className="wk-field-label">
                {t("common.taskEditor.fields.resourceLink")}
              </span>
              <input
                type="url"
                value={editForm.link || ""}
                onChange={(event) => update({ link: event.target.value })}
                placeholder={t(
                  "common.taskEditor.fields.resourcePlaceholder",
                )}
                className="wk-input"
              />
            </label>

            <dl className="wk-editor-meta">
              <div>
                <dt>{t("common.taskEditor.fields.category")}</dt>
                <dd>{editTaskModal.category || t("common.taskEditor.fields.none")}</dd>
              </div>
              <div>
                <dt>{t("common.taskEditor.fields.createdBy")}</dt>
                <dd>
                  {editTaskModal.user_name || t("common.unknown")}
                </dd>
              </div>
              <div>
                <dt>{t("common.taskEditor.fields.created")}</dt>
                <dd>{formatDay(editTaskModal.created_at) || "—"}</dd>
              </div>
            </dl>
          </details>

          {error ? (
            <p className="wk-editor-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              {error}
            </p>
          ) : null}
        </div>

        <footer className="wk-editor-foot">
          <button type="button" className="stf-btn" onClick={close}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="stf-btn pr"
            onClick={save}
            disabled={saving || !editForm.name.trim()}
          >
            {saving ? (
              <Loader2 size={15} className="wk-spin" aria-hidden="true" />
            ) : (
              <Check size={15} aria-hidden="true" />
            )}
            {saving ? t("common.saving") : t("common.save")}
          </button>
        </footer>
      </aside>
    </div>
  );
}
