"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  ClipboardList,
  CornerDownRight,
  FileText,
  Plus,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { getWeekNumber } from "@/spaces/staff/core/components/op-report/dates";
import {
  activeBlockers,
  formatDue,
  historyForType,
  openCarryOverTasks,
  requestState,
  requestTone,
  taskGroupLabel,
  tasksForWeek,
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

// How many earlier weeks the history table lists besides the open one.
const HISTORY_ROWS = 8;

/**
 * Monday Stand-Up — the planning half of the week.
 *
 * The page is a calm overview: whether the week has been handed in, then the
 * weeks as a table. The open week unfolds into its tasks; editing the plan
 * happens in the stand-up panel (which holds the task board), so this view
 * never becomes a second editor.
 */
export default function StandupWorkspace({
  weekInfo,
  existingReport,
  history,
  tasks,
  projects,
  now,
  saving,
  onOpenNewStandup,
  onOpenStandup,
  onOpenHistoricalWeek,
  onOpenTaskCreation,
}) {
  const { t, lang } = useI18n();
  // A row the reader opened or closed by hand; the others keep their default
  // (the selected week is open, the earlier weeks are closed).
  const [toggled, setToggled] = useState({});

  const state = requestState(existingReport);
  const hasReport = state !== "none";
  // `ctx` carries the clock as a timestamp; this view reads calendar fields.
  const today = now instanceof Date ? now : new Date(now);
  const currentWeek = getWeekNumber(today);
  const currentYear = today.getFullYear();
  const isCurrent =
    weekInfo.week === currentWeek && weekInfo.year === currentYear;
  const carryOver = useMemo(
    () => openCarryOverTasks(tasks, weekInfo),
    [tasks, weekInfo],
  );

  // The selected week first (even without a report yet), then the earlier ones.
  const rows = useMemo(() => {
    const earlier = historyForType(history, "standup")
      .filter(
        (report) =>
          report.week_number !== weekInfo.week || report.year !== weekInfo.year,
      )
      .slice(0, HISTORY_ROWS)
      .map((report) => ({
        key: `${report.year}-${report.week_number}`,
        week: report.week_number,
        year: report.year,
        state: report.status === "submitted" ? "submitted" : "draft",
        report,
        selected: false,
      }));
    return [
      {
        key: `${weekInfo.year}-${weekInfo.week}`,
        week: weekInfo.week,
        year: weekInfo.year,
        state,
        report: existingReport,
        selected: true,
      },
      ...earlier,
    ];
  }, [history, weekInfo, state, existingReport]);

  const openLabel = hasReport
    ? t(
        isCurrent
          ? "staff.weekly.standup.editEditor"
          : "staff.weekly.standup.viewOnly",
      )
    : t("staff.weekly.standup.createStandup");

  const stateLabel = (value) =>
    t(
      value === "submitted"
        ? "staff.weekly.status.submitted"
        : value === "draft"
          ? "staff.weekly.status.draft"
          : "staff.weekly.status.none",
    );

  const weekLabel = t("staffMisc.front.dashboard.weekLabel", {
    week: weekInfo.week,
    year: weekInfo.year,
  });

  const taskRow = (task, isSub = false) => {
    const blockers = activeBlockers(task).length;
    const due = formatDue(task.end_date || task.due_date, lang);
    return (
      <tr key={task.id} className={isSub ? "wk-sub-row" : ""}>
        <td>
          <span className="wk-cell-title">
            {isSub ? (
              <CornerDownRight size={13} aria-hidden="true" />
            ) : (
              <span
                className={`wk-dot ${STATUS_TONE[task.status] || ""}`}
                aria-hidden="true"
              />
            )}
            <span className={task.status === "completed" ? "wk-done-text" : ""}>
              {task.title}
            </span>
          </span>
        </td>
        <td className="wk-cell-muted">
          {isSub ? "" : taskGroupLabel(task, projects) || "—"}
        </td>
        <td className="wk-cell-muted">{due || "—"}</td>
        <td>
          {blockers > 0 ? (
            <span className="wk-blocker-count">
              <ShieldAlert size={12} aria-hidden="true" />
              {blockers}
            </span>
          ) : (
            <span className="wk-cell-muted">—</span>
          )}
        </td>
        <td>
          <span className={`stf-tag ${STATUS_TONE[task.status] || ""}`}>
            {t(STATUS_KEYS[task.status] || STATUS_KEYS.pending)}
          </span>
        </td>
      </tr>
    );
  };

  const detail = (row) => {
    const weekTasks = tasksForWeek(tasks, { week: row.week, year: row.year });
    const canOpen = row.selected ? hasReport || isCurrent : true;
    const onOpen = row.selected
      ? hasReport
        ? onOpenStandup
        : onOpenNewStandup
      : () => onOpenHistoricalWeek(row.report);
    const label = row.selected
      ? openLabel
      : t("staff.weekly.standup.viewOnly");

    return (
      <div className="wk-row-detail">
        <div className="wk-row-detail-head">
          <span className="wk-eyebrow">{t("staff.weekly.standup.planned")}</span>
          <div className="wk-actions">
            {row.selected && isCurrent ? (
              <button
                type="button"
                className="stf-btn sm"
                onClick={() =>
                  onOpenTaskCreation({
                    week_number: weekInfo.week,
                    year: weekInfo.year,
                  })
                }
              >
                <Plus size={14} aria-hidden="true" />
                {t("staff.weekly.standup.addTask")}
              </button>
            ) : null}
            {canOpen ? (
              <button
                type="button"
                className="stf-btn pr sm"
                onClick={onOpen}
                disabled={saving}
              >
                <FileText size={14} aria-hidden="true" />
                {label}
              </button>
            ) : null}
          </div>
        </div>

        {weekTasks.length > 0 ? (
          <div className="wk-table-wrap inner">
            <table className="wk-table">
              <thead>
                <tr>
                  <th>{t("staff.table.task")}</th>
                  <th>{t("staff.table.project")}</th>
                  <th>{t("staff.table.due")}</th>
                  <th>{t("staff.table.blockers")}</th>
                  <th>{t("staff.table.status")}</th>
                </tr>
              </thead>
              <tbody>
                {weekTasks.flatMap((task) => [
                  taskRow(task),
                  ...(task.subtasks || []).map((subtask) =>
                    taskRow(subtask, true),
                  ),
                ])}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="stf-empty wk-empty">
            <ClipboardList size={30} aria-hidden="true" />
            <p className="wk-empty-title">
              {t("staff.weekly.standup.emptyTitle")}
            </p>
            <p>
              {t(
                row.selected && isCurrent
                  ? "staff.weekly.standup.emptyBody"
                  : "staff.weekly.standup.noPlanPast",
              )}
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="wk-standup">
      {state === "submitted" ? (
        <div className="stf-banner g">
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <b>{t("staff.opReport.alreadySubmitted")}</b>
            <p>{weekLabel}</p>
          </div>
        </div>
      ) : (
        <div className="stf-banner o">
          <Clock size={20} aria-hidden="true" />
          <div>
            <b>{t("staffMisc.front.weekly.pendingTitle")}</b>
            <p>
              {weekLabel} · {t("staff.weekly.tabs.standup")}
            </p>
          </div>
        </div>
      )}

      <div className="wk-standup-head">
        <div>
          <h2 className="wk-standup-title">{t("staff.weekly.tabs.standup")}</h2>
          <p className="stf-sub">{t("staff.opReport.manageWeeklyPlans")}</p>
        </div>
        {hasReport || isCurrent ? (
          <button
            type="button"
            className="stf-btn pr"
            onClick={hasReport ? onOpenStandup : onOpenNewStandup}
            disabled={saving}
          >
            <Plus size={15} aria-hidden="true" />
            {openLabel}
          </button>
        ) : null}
      </div>

      {isCurrent && carryOver.length > 0 ? (
        <div className="wk-editor-banner accent wk-carryover">
          <RotateCcw size={16} aria-hidden="true" />
          <span className="wk-editor-banner-text">
            {t("staff.weekly.standup.carryoverHint", {
              count: carryOver.length,
            })}
          </span>
          <button
            type="button"
            className="stf-btn sm"
            onClick={onOpenNewStandup}
          >
            {t("staff.weekly.standup.reviewCarryover")}
          </button>
        </div>
      ) : null}

      <div className="wk-table-wrap">
        <table className="wk-table">
          <thead>
            <tr>
              <th>{t("staff.table.week")}</th>
              <th>{t("staff.table.totalTasks")}</th>
              <th>{t("staff.table.status")}</th>
              <th className="end">{t("staff.table.actions")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const open =
                row.key in toggled ? toggled[row.key] : row.selected;
              const count = tasksForWeek(tasks, {
                week: row.week,
                year: row.year,
              }).length;
              return [
                <tr className="wk-week-row" key={row.key}>
                  <td>
                    <span className="wk-history-week">
                      {t("staff.weekly.weekNavigator.weekLabel", {
                        week: row.week,
                      })}
                      <span className="wk-history-year">{row.year}</span>
                    </span>
                  </td>
                  <td className="wk-cell-muted">
                    {t("staff.weekly.standup.taskCount", { count })}
                  </td>
                  <td>
                    <span className={`stf-tag ${requestTone(row.state)}`}>
                      {stateLabel(row.state)}
                    </span>
                  </td>
                  <td className="end">
                    <button
                      type="button"
                      className="wk-link"
                      aria-expanded={open}
                      onClick={() =>
                        setToggled((previous) => ({
                          ...previous,
                          [row.key]: !open,
                        }))
                      }
                    >
                      {open ? t("common.collapse") : t("common.view")}
                      <ChevronDown
                        size={13}
                        className={open ? "rotate-180" : ""}
                        aria-hidden="true"
                      />
                    </button>
                  </td>
                </tr>,
                open ? (
                  <tr className="wk-detail-row" key={`${row.key}-detail`}>
                    <td colSpan={4}>{detail(row)}</td>
                  </tr>
                ) : null,
              ];
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
