import { BarChart3 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function SummaryWeekCard({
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
  const activeBlockers = summaryBlockers.filter(
    (blocker) => blocker.status === "active",
  ).length;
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
        <h3 className="wk-summary-title">
          {t("staff.weekly.weekNavigator.weekLabel", {
            week: weekInfo.week,
          })}
          <span className="wk-summary-range">{weekInfo.year}</span>
        </h3>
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
    </section>
  );
}
