"use client";

import React, { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import {
  Layers,
  Users,
  Rocket,
  Briefcase,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  BarChart3,
  ChevronDown,
} from "lucide-react";
import { useRouter } from "next/navigation";
import DashboardHeader from "@/spaces/admin/components/dashboard-page/DashboardHeader";
import StatCard from "@/spaces/admin/components/dashboard-page/StatCard";
import SectionHeader from "@/spaces/admin/components/dashboard-page/SectionHeader";
import StaffCalendar from "@/components/shared/calendar/StaffCalendar";
import StaffMiniCalendar from "@/components/shared/calendar/StaffMiniCalendar";
import { WeekCard } from "@/components/shared/calendar/WeekCard";
import NeedsYouCard from "@/components/shared/dashboard/NeedsYouCard";
import QuickCreateModal from "@/components/shared/calendar/QuickCreateModal";
import { dateKey, isoWeek, normalizeEvents } from "@/components/shared/calendar/calendarModel";
import { todayTasks } from "@/components/shared/dashboardModel";
import AppModal from "@/components/ui/AppModal";
import UpcomingWidget from "@/spaces/admin/components/dashboard-page/UpcomingWidget";
import {
  TasksSummaryWidget,
  BlockersSummaryWidget,
} from "@/spaces/admin/components/dashboard-page/SummaryWidgets";
import AssignmentsPanel from "@/spaces/admin/components/dashboard-page/AssignmentsPanel";
import KpiProgressSection from "@/spaces/admin/components/dashboard-page/KpiProgressSection";
import { ActiveProgramsCard } from "@/spaces/admin/components/dashboard-page/ProgramActivity";
import { BlockerRateCard } from "@/spaces/admin/components/dashboard-page/NavCards";
import {
  TeamSummaryStats,
  StaffReportTable,
  CollapseTableButton,
} from "@/spaces/admin/components/dashboard-page/TeamAccountability";
import { LatestBlockersCard } from "@/spaces/admin/components/dashboard-page/RisksSection";
import TaskDetailDrawer from "@/spaces/admin/components/dashboard-page/TaskDetailDrawer";
import { useAdminDashboardData } from "./hooks/useAdminDashboardData";
import { useAdminWidgetData } from "./hooks/useAdminWidgetData";
import { useAdminSections } from "./hooks/useAdminSections";
import { useAdminActions } from "./hooks/useAdminActions";
import { useAdminCalendar } from "./hooks/useAdminCalendar";
import { useGoogleCalendar } from "@/components/shared/integrations/useGoogleCalendar";

const ASSIGNMENTS_PER_PAGE = 5;

export default function AdminDashboard() {
  const router = useRouter();
  const { t, lang } = useI18n();

  const dashboardData = useAdminDashboardData({ router, t, lang });
  const { accountability } = dashboardData;
  const googleCalendar = useGoogleCalendar({ t, withEvents: true });
  const widgetData = useAdminWidgetData({ t, lang, externalItems: googleCalendar.events });
  const sections = useAdminSections();
  const actions = useAdminActions({ 
    tasks: widgetData.tasks, 
    assignments: widgetData.assignments, 
    fetchWidgetData: widgetData.fetchWidgetData, 
    t, 
    lang, 
    router 
  });

  const calendar = useAdminCalendar({
    tasks: widgetData.tasks,
    assignments: widgetData.assignments,
    fetchWidgetData: widgetData.fetchWidgetData,
    externalItems: googleCalendar.events,
  });

  // A Google Calendar entry has no task drawer: it opens in Google instead.
  const selectCalendarItem = (item) => {
    if (item?.source === "google") {
      if (item.html_link) window.open(item.html_link, "_blank", "noopener,noreferrer");
      return;
    }
    widgetData.setSelectedTask(item);
  };

  // The reduced week calendar and today's work beside it, as on the staff
  // dashboard; the month view and the full calendar open in a modal.
  // null | { mode: "mini" | "full", key }
  const [calendarModal, setCalendarModal] = useState(null);
  const [formRequest, setFormRequest] = useState(null);
  const [busyTask, setBusyTask] = useState(null);
  const [assignmentsPage, setAssignmentsPage] = useState(1);
  const calendarItems = useMemo(() => normalizeEvents(calendar.events), [calendar.events]);
  const todayKey = dateKey(calendar.now);
  const todaysTasks = useMemo(() => todayTasks(calendarItems, todayKey), [calendarItems, todayKey]);
  const todaysMeetings = useMemo(
    () => calendarItems.filter((item) => item.kind === "meeting" && item.key === todayKey),
    [calendarItems, todayKey],
  );
  const toggleTask = async (task, checked) => {
    setBusyTask(task.id);
    await calendar.onSetStatus({ relatedId: task.id }, checked ? "completed" : "pending");
    setBusyTask(null);
  };
  const openCalendarTask = (item) => {
    const task = item.raw?.task || widgetData.tasks.find((entry) => String(entry.id) === String(item.relatedId));
    if (task) widgetData.setSelectedTask(task);
  };

  // Same rule for the calendar's own items: a Google entry carries the link on
  // its original row and opens in Google; a task opens its drawer.
  const openCalendarExternal = (item) => {
    const link = item?.raw?.html_link || item?.html_link;
    if (link) window.open(link, "_blank", "noopener,noreferrer");
  };

  return (
    <>
      <div className="stf text-left" style={{ paddingBottom: 80 }}>
        <DashboardHeader onNewProgram={() => router.push("/admin/programs/new")} />

        <div className="stf-grid wk">
          <WeekCard
            now={calendar.now}
            items={calendarItems}
            week={isoWeek(calendar.now).week}
            googleCalendar={googleCalendar}
            onOpenCalendar={(key) => setCalendarModal({ mode: "mini", key })}
          />
          <NeedsYouCard
            tasks={todaysTasks}
            blockers={widgetData.activeBlockers}
            meetings={todaysMeetings}
            assignments={widgetData.assignments}
            busyTask={busyTask}
            actionId={actions.processingId}
            onToggleTask={toggleTask}
            onAddTask={() => setFormRequest({ id: Date.now(), type: "task" })}
            onAddMeeting={() => setFormRequest({ id: Date.now(), type: "meeting" })}
            onAssignmentAction={(taskId, action) => actions.handleAssignmentAction({ id: taskId }, action)}
            onOpenTasks={() => router.push("/admin/operations/tasks")}
            onOpenBlockers={() => router.push("/admin/operations/blockers")}
          />
        </div>

        <AppModal isOpen={calendarModal?.mode === "mini"} onClose={() => setCalendarModal(null)} title={t("staffMisc.front.dashboard.myCalendar")} size="sm">
          <StaffMiniCalendar
            items={calendarItems}
            now={calendar.now}
            initialKey={calendarModal?.key}
            onMonthChange={() => {}}
            onFull={() => setCalendarModal({ mode: "full" })}
            onOpenItem={(item) => {
              if (item.kind !== "task" || item.relatedId == null) return;
              setCalendarModal(null);
              openCalendarTask(item);
            }}
          />
        </AppModal>
        <AppModal isOpen={calendarModal?.mode === "full"} onClose={() => setCalendarModal(null)} title={t("staffMisc.front.calendar.title")} size="xl">
          {calendarModal?.mode === "full" && (
            <StaffCalendar
              events={calendar.events}
              now={calendar.now}
              loading={false}
              onRangeChange={calendar.onRangeChange}
              onOpenTask={(item) => {
                setCalendarModal(null);
                openCalendarTask(item);
              }}
              onOpenExternal={openCalendarExternal}
              onSetStatus={calendar.onSetStatus}
              onCreateTask={calendar.onCreateTask}
              onCreateMeeting={calendar.onCreateMeeting}
              extraLegend={
                googleCalendar.status?.connected
                  ? [{ key: "google", label: t("googleCalendar.legend"), color: "var(--stf-google)" }]
                  : []
              }
            />
          )}
        </AppModal>
        <QuickCreateModal request={formRequest} now={calendar.now} onCreateTask={calendar.onCreateTask} onCreateMeeting={calendar.onCreateMeeting} />

        <div className="stf-grid g3">
          <UpcomingWidget calendarTasks={widgetData.calendarTasks} onSelectTask={selectCalendarItem} />
          <TasksSummaryWidget tasks={widgetData.tasks} onOpen={() => router.push("/admin/operations/tasks")} />
          <BlockersSummaryWidget blockers={widgetData.activeBlockers} onOpen={() => router.push("/admin/operations/blockers")} />
        </div>

        <AssignmentsPanel
          assignments={widgetData.assignments}
          assignmentsLoading={widgetData.assignmentsLoading}
          processingId={actions.processingId}
          page={assignmentsPage}
          perPage={ASSIGNMENTS_PER_PAGE}
          lang={lang}
          onAction={actions.handleAssignmentAction}
          onPageChange={setAssignmentsPage}
        />

        <div className="stf-sec">
          <SectionHeader
            number="A"
            title={t("admin.programOperations")}
            subtitle={t("admin.sectionSubtitles.educationalPerformance")}
            icon={Briefcase}
            color="bg-brand-orange/10 text-[var(--brand-orange)]"
            action={
              <button
                onClick={() => router.push("/admin/programs")}
                className="text-[10px] font-bold text-[var(--brand-orange)] uppercase hover:underline"
              >
                {t("admin.viewAllPrograms")}
              </button>
            }
          />
          <div className="stf-grid c4">
            <StatCard
              title={t("admin.activePrograms")}
              value={dashboardData.stats.programs}
              icon={Layers}
              color="text-[var(--brand-orange)]"
              badge={t("status.live")}
              onClick={() => router.push("/admin/programs")}
              loading={dashboardData.loading}
            />
            <StatCard
              title={t("admin.totalParticipants")}
              value={dashboardData.stats.participants}
              icon={Users}
              color="text-blue-500"
              onClick={() => router.push("/staff/crm/contacts")}
              loading={dashboardData.loading}
            />
            <StatCard
              title={t("admin.operationalStaff")}
              value={dashboardData.stats.totalStaff}
              icon={Rocket}
              color="text-emerald-500"
              subtitle={t("admin.sectionSubtitles.adminsAndStaff")}
              onClick={() => router.push("/admin/security/access")}
              loading={dashboardData.loading}
            />
            <StatCard
              title={t("admin.projects")}
              value={dashboardData.stats.projects ?? dashboardData.stats.totalProjects ?? 0}
              icon={Briefcase}
              color="text-purple-500"
              subtitle={t("admin.sectionSubtitles.activeInternalProjects")}
              onClick={() => router.push("/admin/operations/projects")}
              loading={dashboardData.loading}
            />
          </div>

          {/* The recent-activity feed was removed: it reported on nothing the
              section is read for. The active programmes keep the row to
              themselves, so their names are no longer truncated. */}
          <ActiveProgramsCard
            programs={dashboardData.activePrograms}
            loading={dashboardData.loading}
            lang={lang}
            onOpen={(program) => router.push(`/admin/programs/${program.id}`)}
            onViewAll={() => router.push("/admin/programs")}
          />

          <KpiProgressSection
            programs={dashboardData.kpiSummary}
            onOpen={(program) => router.push(`/admin/programs/${program.id}`)}
          />
        </div>


        <div className="stf-sec">
          <SectionHeader
            number="B"
            title={t("admin.internalOperations")}
            subtitle={t("admin.sectionSubtitles.staffReporting")}
            icon={BarChart3}
            color="bg-indigo-500/10 text-indigo-500"
            action={
              <button
                onClick={() => router.push("/admin/reports/op-reports")}
                className="text-[10px] font-bold text-indigo-400 uppercase hover:underline"
              >
                {t("admin.viewAllReports")}
              </button>
            }
          />
          <div className="stf-grid g2">
            <StatCard
              title={t("admin.mondayStandups")}
              value={`${accountability.standupsThisWeek}/${accountability.expected}`}
              icon={Calendar}
              color="text-[var(--brand-orange)]"
              subtitle={t("admin.accountability.thisWeek", { week: accountability.week.week })}
              loading={dashboardData.loading}
              onClick={() => router.push("/admin/reports/op-reports")}
            />
            <StatCard
              title={t("admin.fridayRetros")}
              value={`${accountability.retrosThisWeek}/${accountability.expected}`}
              icon={CheckCircle2}
              color="text-emerald-500"
              subtitle={
                accountability.retroDue
                  ? t("admin.accountability.thisWeek", { week: accountability.week.week })
                  : t("admin.accountability.dueFriday")
              }
              loading={dashboardData.loading}
              onClick={() => router.push("/admin/reports/op-reports")}
            />
          </div>

          <BlockerRateCard
            accountability={accountability}
            onOpen={() => router.push("/admin/reports/op-reports")}
          />
        </div>

        <div className="stf-sec">
          <SectionHeader
            number="C"
            title={t("admin.teamAccountability")}
            subtitle={t("admin.sectionSubtitles.reportingReliability")}
            icon={Users}
            color="bg-emerald-500/10 text-emerald-500"
            action={
              <button
                onClick={() => sections.toggleSection("teamTable")}
                className="text-[10px] font-bold text-[var(--text-secondary)] uppercase hover:text-[var(--text-primary)] transition-all flex items-center gap-1"
              >
                {sections.expandedSections.teamTable
                  ? t("common.collapse")
                  : t("common.expand")}{" "}
                <ChevronDown
                  className={`w-3 h-3 transition-transform ${sections.expandedSections.teamTable ? "rotate-180" : ""}`}
                />
              </button>
            }
          />

          <TeamSummaryStats accountability={accountability} />

          {(sections.expandedSections.teamTable || accountability.rows.length <= 6) && (
            <StaffReportTable
              accountability={accountability}
              loading={dashboardData.loading}
              lang={lang}
            />
          )}
          {sections.expandedSections.teamTable && accountability.rows.length > 6 && (
            <CollapseTableButton onCollapse={() => sections.toggleSection("teamTable")} />
          )}
        </div>

        <div className="stf-sec">
          <SectionHeader
            number="D"
            title={t("admin.risksAndBlockers")}
            subtitle={t("admin.sectionSubtitles.recurringProblems")}
            icon={AlertTriangle}
            color="bg-rose-500/10 text-rose-500"
          />
          <LatestBlockersCard
            blockers={widgetData.activeBlockers}
            lang={lang}
            onOpenAll={() => router.push("/admin/operations/blockers")}
          />
        </div>
      </div>

      <TaskDetailDrawer
        task={widgetData.selectedTask}
        lang={lang}
        onClose={() => widgetData.setSelectedTask(null)}
      />
    </>
  );
}