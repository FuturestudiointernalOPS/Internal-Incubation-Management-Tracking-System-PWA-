"use client";

import { useMemo } from "react";
import {
  CheckCircle2,
  Clock,
  ListChecks,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import { useI18n } from "@/lib/i18n";
import WeeklyTaskList from "@/spaces/staff/core/components/op-report/WeeklyTaskList";
import {
  formatWeekRange,
  reportPresence,
  tasksForWeek,
  weekStats,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

/**
 * Friday Retro — the reviewing half of the week.
 *
 * The same tasks the stand-up planned, with the actions that close a week:
 * tick a task off, change its status, open a blocker, or expand its sub-tasks.
 * A task with an active blocker is refused by the server; the row also says so
 * before it is attempted.
 */
export default function RetroWorkspace({
  weekInfo,
  tasks,
  projects,
  history,
  expandedTasks,
  updatingTasks,
  onToggleTask,
  onToggleSubtasks,
  onToggleSubtask,
  onChangeStatus,
  onOpenBlocker,
  onOpenTask,
}) {
  const { t, lang } = useI18n();
  const weekTasks = useMemo(
    () => tasksForWeek(tasks, weekInfo),
    [tasks, weekInfo],
  );
  const stats = useMemo(() => weekStats(weekTasks), [weekTasks]);
  const presence = useMemo(
    () => reportPresence(history, weekInfo),
    [history, weekInfo],
  );
  const range = formatWeekRange(weekInfo.week, weekInfo.year, lang);

  const figure = (label, value, Icon, tone) => (
    <div className={`wk-mini ${tone || ""}`} key={label}>
      <span className="wk-mini-label">
        {Icon ? <Icon size={13} aria-hidden="true" /> : null}
        {label}
      </span>
      <span className="wk-mini-value">{value}</span>
    </div>
  );

  const reportChip = (done, label) => (
    <span className={`stf-tag ${done ? "g" : ""}`}>
      {done ? <CheckCircle2 size={12} aria-hidden="true" /> : null}
      {label}
    </span>
  );

  return (
    <div className="wk-retro">
      <section className="stf-card wk-retro-head">
        <div className="wk-retro-copy">
          <span className="wk-eyebrow">{range}</span>
          <h2 className="wk-status-title">
            {t("staff.weekly.retro.heading")}
          </h2>
          <p className="wk-note">{t("staff.weekly.retro.subtitle")}</p>
          <div className="wk-report-chips">
            {reportChip(
              presence.standup,
              t(
                presence.standup
                  ? "staff.weekly.retro.standupDone"
                  : "staff.weekly.retro.standupPending",
              ),
            )}
            {reportChip(
              presence.retro,
              t(
                presence.retro
                  ? "staff.weekly.retro.retroDone"
                  : "staff.weekly.retro.retroPending",
              ),
            )}
          </div>
        </div>
        <div className="wk-retro-progress">
          <span className="wk-retro-pct">{stats.progress}%</span>
          <span className="wk-mini-label">
            {t("staff.weekly.retro.progress")}
          </span>
          <div
            className="wk-progress"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={stats.progress}
            aria-label={t("staff.weekly.retro.progress")}
          >
            <i style={{ width: `${stats.progress}%` }} />
          </div>
        </div>
      </section>

      <div className="wk-mini-grid wk-retro-figures">
        {figure(
          t("staff.weekly.retro.total"),
          stats.planned,
          ListChecks,
        )}
        {figure(
          t("staff.weekly.retro.completed"),
          stats.completed,
          CheckCircle2,
          "ok",
        )}
        {figure(
          t("staff.weekly.retro.unfinished"),
          stats.unfinished,
          Clock,
        )}
        {figure(
          t("staff.weekly.retro.carried"),
          stats.carried,
          RotateCcw,
          "warn",
        )}
        {figure(
          t("staff.weekly.retro.blockers"),
          stats.blockers,
          ShieldAlert,
          "bad",
        )}
      </div>

      <section className="wk-section">
        <SectionHead
          icon={ListChecks}
          title={t("staff.weekly.retro.taskListTitle")}
          subtitle={t("staff.weekly.retro.taskListSubtitle")}
        />
        {weekTasks.length > 0 ? (
          <WeeklyTaskList
            tasks={weekTasks}
            projects={projects}
            mode="retro"
            lang={lang}
            expanded={expandedTasks}
            onToggleExpand={onToggleSubtasks}
            onOpenTask={onOpenTask}
            onToggleTask={onToggleTask}
            onToggleSubtask={onToggleSubtask}
            onChangeStatus={onChangeStatus}
            onAddBlocker={onOpenBlocker}
            updatingTasks={updatingTasks}
          />
        ) : (
          <div className="stf-empty wk-empty">
            <ListChecks size={30} aria-hidden="true" />
            <p className="wk-empty-title">
              {t("staff.weekly.retro.emptyTitle")}
            </p>
            <p>{t("staff.weekly.retro.emptyBody")}</p>
          </div>
        )}
      </section>
    </div>
  );
}
