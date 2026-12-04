import { useMemo, useState } from "react";
import { AlertTriangle, Clock, Plus, Send, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import TaskManager from "@/components/shared/tasks/TaskManager";
import {
  requestState,
  tasksForWeek,
  weekStats,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

/**
 * The stand-up workspace: the week's task board, opened from the plan card.
 *
 * It is a full-height sheet on a phone and a wide panel on a desk. The board
 * does the work; this frame only says which week is open, whether there is a
 * draft to recover, and how the week is handed in.
 */
export default function StandupDraftModal({
  assignedProjects,
  draftAvailable,
  existingReport,
  isHistorical,
  onClose,
  onDiscardDraft,
  onRestoreDraft,
  onSubmit,
  readOnly,
  refreshTasks,
  saving,
  tasks,
  user,
  weekInfo,
}) {
  const { t } = useI18n();
  const [newTaskRequest, setNewTaskRequest] = useState(0);
  const locked = readOnly || isHistorical;
  const reportState = requestState(existingReport);
  const stats = useMemo(
    () => weekStats(tasksForWeek(tasks, weekInfo)),
    [tasks, weekInfo],
  );

  return (
    <div
      className="wk-editor-overlay"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="standup-editor-title"
        className="wk-editor-frame"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="wk-editor-head">
          <div>
            <p className="wk-eyebrow">
              {locked
                ? t("staff.weekly.standup.viewOnly")
                : t("staff.weekly.tabs.standup")}
            </p>
            <h2 id="standup-editor-title" className="wk-editor-title">
              {t("staff.opReport.standupWeek")} {weekInfo.week}
              <span className="wk-editor-year">{weekInfo.year}</span>
            </h2>
          </div>
          <div className="wk-editor-head-actions">
            {!locked ? (
              <button
                type="button"
                className="stf-btn pr sm"
                onClick={() => setNewTaskRequest((previous) => previous + 1)}
              >
                <Plus size={14} aria-hidden="true" />
                {t("staff.weekly.standup.addTask")}
              </button>
            ) : null}
            <button
              type="button"
              className="wk-icon-btn"
              onClick={onClose}
              aria-label={t("common.close")}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="wk-editor-sub">
          <div className="wk-editor-progress">
            <div
              className="wk-progress"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stats.progress}
              aria-label={t("staff.weekly.standup.progress")}
            >
              <i style={{ width: `${stats.progress}%` }} />
            </div>
            <span className="wk-editor-progress-label">
              {t("staff.weekly.card.progressLabel", {
                done: stats.completed,
                total: stats.planned,
              })}
            </span>
          </div>
          <div className="wk-chips">
            <span className="wk-chip">
              {t("staff.weekly.card.chipTasks", { count: stats.planned })}
            </span>
            {stats.carried > 0 ? (
              <span className="wk-chip warn">
                {t("staff.weekly.card.chipCarried", { count: stats.carried })}
              </span>
            ) : null}
            {stats.blockers > 0 ? (
              <span className="wk-chip bad">
                {t("staff.weekly.card.chipBlockers", { count: stats.blockers })}
              </span>
            ) : null}
          </div>
        </div>

        <div className="wk-editor-body">
          {isHistorical ? (
            <div className="wk-editor-banner warn">
              <AlertTriangle size={17} aria-hidden="true" />
              <span>{t("staff.opReport.lockedWeek")}</span>
            </div>
          ) : null}

          {draftAvailable && !isHistorical ? (
            <div className="wk-editor-banner accent">
              <Clock size={17} aria-hidden="true" />
              <span className="wk-editor-banner-text">
                {t("staff.opReport.draftPrompt")}
              </span>
              <div className="wk-editor-banner-actions">
                <button
                  type="button"
                  className="stf-btn sm"
                  onClick={onDiscardDraft}
                >
                  {t("staff.opReport.discard")}
                </button>
                <button
                  type="button"
                  className="stf-btn pr sm"
                  onClick={onRestoreDraft}
                >
                  {t("staff.opReport.restoreDraft")}
                </button>
              </div>
            </div>
          ) : null}

          <div className="wk-editor-section">
            <TaskManager
              mode="standup"
              userId={user?.cid || user?.id}
              userName={user?.name || ""}
              projects={assignedProjects}
              taskList={tasks}
              onTasksChange={refreshTasks}
              weekInfo={weekInfo}
              showCarryOver={true}
              readOnly={locked}
              requestNewTask={newTaskRequest}
              newTaskModal
            />
          </div>

          {!locked ? (
            <p className="wk-note">{t("staff.weekly.standup.editorHint")}</p>
          ) : null}
        </div>

        <footer className="wk-editor-foot">
          {/* What the week's report says now: the tasks themselves are saved
              as they change, the report is what "Submit week" hands in. */}
          {saving || reportState !== "none" ? (
            <span className="wk-save-state">
              {saving
                ? t("common.saving")
                : t(
                    reportState === "submitted"
                      ? "staff.weekly.status.submitted"
                      : "staff.weekly.status.draft",
                  )}
            </span>
          ) : null}
          <button type="button" className="stf-btn" onClick={onClose}>
            {t("common.close")}
          </button>
          {!locked ? (
            <button
              type="button"
              className="stf-btn pr"
              onClick={onSubmit}
              disabled={saving}
            >
              <Send size={15} aria-hidden="true" />
              {saving
                ? t("common.saving")
                : t("staff.weekly.standup.submit")}
            </button>
          ) : null}
        </footer>
      </div>
    </div>
  );
}
