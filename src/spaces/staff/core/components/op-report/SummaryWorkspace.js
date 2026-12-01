"use client";

import { BarChart3, Sparkles } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import SummaryAssignmentsCard from "@/spaces/staff/core/components/op-report/SummaryAssignmentsCard";
import SummaryBlockersCard from "@/spaces/staff/core/components/op-report/SummaryBlockersCard";
import SummaryCarryoverCard from "@/spaces/staff/core/components/op-report/SummaryCarryoverCard";
import SummaryCollaborationCard from "@/spaces/staff/core/components/op-report/SummaryCollaborationCard";
import SummaryOwnerCard from "@/spaces/staff/core/components/op-report/SummaryOwnerCard";
import SummaryProjectsCard from "@/spaces/staff/core/components/op-report/SummaryProjectsCard";
import SummaryTasksTable from "@/spaces/staff/core/components/op-report/SummaryTasksTable";
import SummaryTimelineCard from "@/spaces/staff/core/components/op-report/SummaryTimelineCard";
import SummaryWeekCard from "@/spaces/staff/core/components/op-report/SummaryWeekCard";

/**
 * Weekly Summary — the generated read of the week.
 *
 * Nothing on this tab is typed or stored: every block is derived from the
 * tasks, blockers, projects and activity the week already has. Sections whose
 * data does not exist render nothing.
 */
export default function SummaryWorkspace({
  weekInfo,
  lang,
  now,
  summaryTasks,
  summaryBlockers,
  summaryProjects,
  summaryLoading,
  summaryCollapsed,
  summaryProjectExpanded,
  taskReasons,
  user,
  onToggleProject,
  onToggleSummaryCollapsed,
  onSetTaskReason,
}) {
  const { t } = useI18n();
  const empty =
    !summaryLoading &&
    summaryTasks.length === 0 &&
    summaryBlockers.length === 0;

  return (
    <div className="wk-summary">
      <div className="wk-summary-intro">
        <div>
          <h2 className="wk-status-title">
            {t("staff.weekly.summary.heading")}
          </h2>
          <p className="wk-note">{t("staff.weekly.summary.subtitle")}</p>
        </div>
        <span className="wk-generated">
          <Sparkles size={13} aria-hidden="true" />
          {t("staff.weekly.summary.generatedNote")}
        </span>
      </div>

      {summaryLoading ? (
        <div className="wk-loading" role="status">
          <span className="wk-spinner" aria-hidden="true" />
          {t("common.loading")}
        </div>
      ) : empty ? (
        <div className="stf-empty wk-empty">
          <BarChart3 size={30} aria-hidden="true" />
          <p className="wk-empty-title">
            {t("staff.weekly.summary.emptyTitle")}
          </p>
          <p>{t("staff.weekly.summary.emptyBody")}</p>
        </div>
      ) : (
        <>
          <section className="wk-summary-block">
            <SummaryWeekCard
              lang={lang}
              summaryBlockers={summaryBlockers}
              summaryTasks={summaryTasks}
              weekInfo={weekInfo}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryTasksTable
              summaryProjects={summaryProjects}
              summaryTasks={summaryTasks}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryProjectsCard
              onToggleProject={onToggleProject}
              summaryProjectExpanded={summaryProjectExpanded}
              summaryProjects={summaryProjects}
              summaryTasks={summaryTasks}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryAssignmentsCard
              summaryTasks={summaryTasks}
              user={user}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryBlockersCard
              now={now}
              summaryBlockers={summaryBlockers}
              summaryTasks={summaryTasks}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryCollaborationCard
              summaryCollapsed={summaryCollapsed}
              summaryProjects={summaryProjects}
              summaryTasks={summaryTasks}
              toggleSummaryCollapsed={onToggleSummaryCollapsed}
              user={user}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryCarryoverCard
              onSetTaskReason={onSetTaskReason}
              summaryProjects={summaryProjects}
              summaryTasks={summaryTasks}
              taskReasons={taskReasons}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryOwnerCard
              summaryProjects={summaryProjects}
              summaryTasks={summaryTasks}
            />
          </section>

          <section className="wk-summary-block">
            <SummaryTimelineCard
              lang={lang}
              summaryBlockers={summaryBlockers}
              summaryTasks={summaryTasks}
            />
          </section>
        </>
      )}
    </div>
  );
}
