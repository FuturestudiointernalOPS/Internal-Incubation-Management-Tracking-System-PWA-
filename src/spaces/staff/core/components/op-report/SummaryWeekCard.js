import { BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import {
  formatWeekRange,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

export default function SummaryWeekCard({
  lang,
  summaryBlockers,
  summaryTasks,
  weekInfo,
}) {
  const { t } = useI18n();

  const planned = summaryTasks.length;
  const completed = summaryTasks.filter(
    (task) => task.status === "completed",
  ).length;
  const carriedOver = summaryTasks.filter(
    (task) => task.status === "carried_over",
  ).length;
  const blockersCreated = summaryBlockers.length;
  const blockersResolved = summaryBlockers.filter(
    (blocker) => blocker.status === "resolved",
  ).length;
  const activeBlockers = summaryBlockers.filter(
    (blocker) => blocker.status === "active",
  ).length;
  const projectsCount = new Set(
    summaryTasks
      .filter((task) => task.project_id)
      .map((task) => task.project_id),
  ).size;
  const productivity = planned > 0 ? Math.round((completed / planned) * 100) : 0;

  const figure = (label, value, tone) => (
    <div className={`wk-mini ${tone || ""}`} key={label}>
      <span className="wk-mini-label">{label}</span>
      <span className="wk-mini-value">{value}</span>
    </div>
  );

  return (
    <section className="stf-card wk-summary-hero">
      <div className="wk-summary-hero-top">
        <div>
          <span className="wk-eyebrow">
            {t("staff.weekly.summary.weekOverview")}
          </span>
          <h3 className="wk-summary-title">
            {t("staff.weekly.weekNavigator.weekLabel", {
              week: weekInfo.week,
            })}
            <span className="wk-summary-range">
              {formatWeekRange(weekInfo.week, weekInfo.year, lang)}
            </span>
          </h3>
        </div>
        <span className="stf-tag o">
          <BarChart3 size={12} aria-hidden="true" />
          {t("staff.weekly.summary.productivity")}: {productivity}%
        </span>
      </div>

      <div className="wk-mini-grid wk-summary-figures">
        {figure(t("staff.weekly.summary.planned"), planned)}
        {figure(t("staff.weekly.summary.completed"), completed, "ok")}
        {figure(t("staff.weekly.summary.carried"), carriedOver, "warn")}
        {figure(t("staff.weekly.summary.activeBlockers"), activeBlockers, "bad")}
      </div>

      <div className="wk-summary-foot">
        <span>
          {t("staff.opReport.blockersCreated")}:{" "}
          <b>{blockersCreated}</b>
        </span>
        <span>
          {t("staff.opReport.blockersResolved")}:{" "}
          <b>{blockersResolved}</b>
        </span>
        <span>
          {t("staff.weekly.summary.projects")}: <b>{projectsCount}</b>
        </span>
      </div>
    </section>
  );
}
