"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  FileText,
  Plus,
  RotateCcw,
  ShieldAlert,
  Target,
} from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import { useI18n } from "@/lib/i18n";
import { getWeekNumber } from "@/spaces/staff/core/components/op-report/dates";
import WeeklyTaskList from "@/spaces/staff/core/components/op-report/WeeklyTaskList";
import {
  formatWeekRange,
  historyForType,
  openCarryOverTasks,
  requestState,
  requestTone,
  tasksForWeek,
  weekStats,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

/**
 * Monday Stand-Up — the planning half of the week.
 *
 * It opens on the selected week: its state, its figures and its tasks, with the
 * task-first list as the main body. Editing the plan happens in the stand-up
 * panel (which holds the task board), so the page stays a calm overview instead
 * of a second editor.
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
  onOpenTask,
}) {
  const { t, lang } = useI18n();
  const [openTasks, setOpenTasks] = useState({});

  const weekTasks = useMemo(
    () => tasksForWeek(tasks, weekInfo),
    [tasks, weekInfo],
  );
  const stats = useMemo(() => weekStats(weekTasks), [weekTasks]);
  const state = requestState(existingReport);
  const hasReport = state !== "none";
  // `ctx` carries the clock as a timestamp; this view reads calendar fields.
  const today = now instanceof Date ? now : new Date(now);
  const currentWeek = getWeekNumber(today);
  const currentYear = today.getFullYear();
  const isCurrent =
    weekInfo.week === currentWeek && weekInfo.year === currentYear;
  const range = formatWeekRange(weekInfo.week, weekInfo.year, lang);
  const pastStandups = useMemo(
    () =>
      historyForType(history, "standup").filter(
        (report) =>
          report.week_number !== currentWeek || report.year !== currentYear,
      ),
    [history, currentWeek, currentYear],
  );
  const carryOver = useMemo(
    () => openCarryOverTasks(tasks, weekInfo),
    [tasks, weekInfo],
  );

  const stateLabel = t(
    state === "submitted"
      ? "staff.weekly.status.submitted"
      : state === "draft"
        ? "staff.weekly.status.draft"
        : "staff.weekly.status.none",
  );

  const openLabel = hasReport
    ? t(isCurrent ? "staff.weekly.standup.editEditor" : "staff.weekly.standup.viewOnly")
    : t("staff.weekly.standup.createStandup");

  const toggleTask = (task) =>
    setOpenTasks((previous) => ({
      ...previous,
      [task.id]: !previous[task.id],
    }));

  const figure = (label, value) => (
    <div className="wk-mini" key={label}>
      <span className="wk-mini-label">{label}</span>
      <span className="wk-mini-value">{value}</span>
    </div>
  );

  return (
    <div className="wk-standup">
      <div className="wk-status-grid">
        <section className="stf-card wk-status-card">
          <div className="wk-status-top">
            <span className={`stf-tag ${requestTone(state)}`}>{stateLabel}</span>
            <span className="wk-status-week">
              <CalendarDays size={14} aria-hidden="true" />
              {range}
            </span>
          </div>
          <h2 className="wk-status-title">
            {t("staff.weekly.standup.weekTitle", {
              week: weekInfo.week,
              year: weekInfo.year,
            })}
          </h2>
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
          <div className="wk-progress-label">
            <span>
              {t("staff.weekly.standup.completedOf", {
                done: stats.completed,
                total: stats.planned,
              })}
            </span>
            <span>{stats.progress}%</span>
          </div>
          <div className="wk-actions">
            {hasReport || isCurrent ? (
              <button
                type="button"
                className="stf-btn pr"
                onClick={hasReport ? onOpenStandup : onOpenNewStandup}
                disabled={saving}
              >
                <FileText size={15} aria-hidden="true" />
                {openLabel}
              </button>
            ) : null}
            {isCurrent ? (
              <button
                type="button"
                className="stf-btn"
                onClick={() =>
                  onOpenTaskCreation({
                    week_number: weekInfo.week,
                    year: weekInfo.year,
                  })
                }
              >
                <Plus size={15} aria-hidden="true" />
                {t("staff.weekly.standup.addTask")}
              </button>
            ) : null}
          </div>
          <p className="wk-note">
            {isCurrent
              ? t("staff.weekly.standup.submitHint")
              : t("staff.weekly.standup.historyHint")}
          </p>
        </section>

        <div className="wk-mini-grid">
          {figure(t("staff.weekly.standup.planned"), stats.planned)}
          {figure(t("staff.weekly.standup.completed"), stats.completed)}
          {figure(t("staff.weekly.standup.carried"), stats.carried)}
          {figure(t("staff.weekly.standup.blockers"), stats.blockers)}
        </div>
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

      <section className="wk-section">
        <SectionHead
          icon={Target}
          title={t("staff.weekly.standup.sectionTitle")}
          subtitle={t("staff.weekly.standup.sectionSubtitle")}
          action={
            isCurrent ? (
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
            ) : null
          }
        />
        {weekTasks.length > 0 ? (
          <WeeklyTaskList
            tasks={weekTasks}
            projects={projects}
            mode="standup"
            lang={lang}
            expanded={openTasks}
            onToggleExpand={toggleTask}
            onOpenTask={onOpenTask}
          />
        ) : (
          <div className="stf-empty wk-empty">
            <ClipboardList size={30} aria-hidden="true" />
            <p className="wk-empty-title">
              {t("staff.weekly.standup.emptyTitle")}
            </p>
            <p>
              {t(
                isCurrent
                  ? "staff.weekly.standup.emptyBody"
                  : "staff.weekly.standup.noPlanPast",
              )}
            </p>
            {isCurrent ? (
              <button
                type="button"
                className="stf-btn pr sm"
                onClick={hasReport ? onOpenStandup : onOpenNewStandup}
              >
                <Plus size={14} aria-hidden="true" />
                {openLabel}
              </button>
            ) : null}
          </div>
        )}
      </section>

      {pastStandups.length > 0 ? (
        <section className="wk-section">
          <SectionHead
            icon={FileText}
            title={t("staff.weekly.standup.historyTitle")}
            subtitle={t("staff.weekly.standup.historySubtitle")}
          />
          <div className="wk-history">
            {pastStandups.slice(0, 8).map((report) => {
              const reportStats = weekStats(
                tasksForWeek(tasks, {
                  week: report.week_number,
                  year: report.year,
                }),
              );
              const submitted = report.status === "submitted";
              return (
                <div className="wk-history-row" key={report.id}>
                  <div className="wk-history-main">
                    <span className="wk-history-week">
                      {t("staff.weekly.weekNavigator.weekLabel", {
                        week: report.week_number,
                      })}
                      <span className="wk-history-year">{report.year}</span>
                    </span>
                    <span
                      className={`stf-tag ${submitted ? "g" : "w"}`}
                    >
                      {t(
                        submitted
                          ? "staff.weekly.status.submitted"
                          : "staff.weekly.status.draft",
                      )}
                    </span>
                  </div>
                  <span className="wk-history-meta">
                    {t("staff.weekly.standup.taskCount", {
                      count: reportStats.planned,
                    })}
                    {reportStats.blockers > 0 ? (
                      <span className="wk-blocker-count">
                        <ShieldAlert size={12} aria-hidden="true" />
                        {reportStats.blockers}
                      </span>
                    ) : null}
                  </span>
                  <button
                    type="button"
                    className="stf-btn sm"
                    onClick={() => onOpenHistoricalWeek(report)}
                  >
                    {t("staff.weekly.standup.viewWeek")}
                    <ChevronDown size={13} className="-rotate-90" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
