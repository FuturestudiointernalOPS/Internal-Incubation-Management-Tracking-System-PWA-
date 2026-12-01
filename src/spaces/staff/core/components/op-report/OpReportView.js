/**
 * The weekly workspace's chrome: one toast, the shared header and the selected
 * perspective. The header owns the week navigator and the history-wide figures;
 * the body is the stand-up, the retro or the summary.
 */

"use client";
import OpReportModals from "@/spaces/staff/core/components/op-report/OpReportModals";
import ReportContent from "@/spaces/staff/core/components/op-report/ReportContent";
import WorkspaceHeader from "@/spaces/staff/core/components/op-report/WorkspaceHeader";

export default function OpReportView({
  toast,
  existingReport,
  history,
  now,
  thisWeek,
  reportType,
  weekInfo,
  onSelectType,
  onNavigateWeek,
  onGoToCurrentWeek,
  ctx,
}) {
  return (
    <>
      <div className="stf wk-page">
        {toast ? (
          <div
            className={`stf-toast ${toast.type === "error" ? "err" : "ok"}`}
            role="status"
            aria-live="polite"
          >
            {toast.msg}
          </div>
        ) : null}

        <WorkspaceHeader
          weekInfo={weekInfo}
          currentWeek={thisWeek}
          history={history}
          now={now}
          reportType={reportType}
          onSelectType={onSelectType}
          onNavigateWeek={onNavigateWeek}
          onGoToCurrentWeek={onGoToCurrentWeek}
        />

        <ReportContent ctx={ctx} existingReport={existingReport} />
      </div>
      <OpReportModals ctx={ctx} />
    </>
  );
}
