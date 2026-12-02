import { useState } from "react";
import { AlertTriangle, Clock, Plus, Send, Target, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import TaskManager from "@/components/shared/tasks/TaskManager";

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

  return (
    <div
      className="fixed inset-0 z-[600] flex items-stretch justify-center bg-black/60 backdrop-blur-sm md:items-center md:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="standup-editor-title"
        className="flex h-full w-full flex-col overflow-hidden bg-[var(--surface-1)] md:mx-auto md:h-auto md:max-h-[90vh] md:max-w-5xl md:rounded-2xl md:border md:border-[var(--border-primary)] md:shadow-2xl"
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
            <h3 className="wk-editor-section-title">
              <Target size={15} aria-hidden="true" />
              {t("staff.opReport.weeklyFocus")}
            </h3>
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
