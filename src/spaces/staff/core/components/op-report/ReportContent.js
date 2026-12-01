/**
 * The three perspectives on one week.
 *
 * The page keeps every state value and every write and hands this block what it
 * reads through `ctx`; the markup lives in the three workspaces below. The names
 * this block reads are listed in the signature — nothing else.
 */

"use client";
import RetroWorkspace from "@/spaces/staff/core/components/op-report/RetroWorkspace";
import StandupWorkspace from "@/spaces/staff/core/components/op-report/StandupWorkspace";
import SummaryWorkspace from "@/spaces/staff/core/components/op-report/SummaryWorkspace";

export default function ReportContent({ ctx, existingReport }) {
  const {
    assignedProjects,
    expandedTasks,
    handleChangeRetroTaskStatus,
    handleOpenBlockerForTask,
    handleOpenHistoricalWeek,
    handleOpenNewStandup,
    handleOpenStandupModal,
    handleOpenTaskCreation,
    handleSetTaskReason,
    handleToggleProject,
    handleToggleRetroSubtask,
    handleToggleRetroSubtasks,
    handleToggleRetroTask,
    history,
    lang,
    now,
    reportType,
    saving,
    setTaskDetail,
    summaryBlockers,
    summaryCollapsed,
    summaryLoading,
    summaryProjectExpanded,
    summaryProjects,
    summaryTasks,
    taskReasons,
    tasks,
    toggleSummaryCollapsed,
    updatingTasks,
    user,
    weekInfo,
  } = ctx;

  if (reportType === "standup") {
    return (
      <StandupWorkspace
        weekInfo={weekInfo}
        existingReport={existingReport}
        history={history}
        tasks={tasks}
        projects={assignedProjects}
        now={now}
        saving={saving}
        onOpenNewStandup={handleOpenNewStandup}
        onOpenStandup={handleOpenStandupModal}
        onOpenHistoricalWeek={handleOpenHistoricalWeek}
        onOpenTaskCreation={handleOpenTaskCreation}
        onOpenTask={setTaskDetail}
        lang={lang}
      />
    );
  }

  if (reportType === "retro") {
    return (
      <RetroWorkspace
        weekInfo={weekInfo}
        tasks={tasks}
        projects={assignedProjects}
        history={history}
        expandedTasks={expandedTasks}
        updatingTasks={updatingTasks}
        onToggleTask={handleToggleRetroTask}
        onToggleSubtasks={handleToggleRetroSubtasks}
        onToggleSubtask={handleToggleRetroSubtask}
        onChangeStatus={handleChangeRetroTaskStatus}
        onOpenBlocker={handleOpenBlockerForTask}
        onOpenTask={setTaskDetail}
        lang={lang}
      />
    );
  }

  return (
    <SummaryWorkspace
      weekInfo={weekInfo}
      lang={lang}
      now={now}
      summaryTasks={summaryTasks}
      summaryBlockers={summaryBlockers}
      summaryProjects={summaryProjects}
      summaryLoading={summaryLoading}
      summaryCollapsed={summaryCollapsed}
      summaryProjectExpanded={summaryProjectExpanded}
      taskReasons={taskReasons}
      user={user}
      onToggleProject={handleToggleProject}
      onToggleSummaryCollapsed={toggleSummaryCollapsed}
      onSetTaskReason={handleSetTaskReason}
    />
  );
}
