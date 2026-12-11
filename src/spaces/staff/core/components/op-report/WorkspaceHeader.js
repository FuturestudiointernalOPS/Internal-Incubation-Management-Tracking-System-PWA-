"use client";

import {
  BarChart3,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Mic,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import AppTabs from "@/components/ui/AppTabs";
import { useI18n } from "@/lib/i18n";
import {
  formatWeekRange,
  regularityTone,
  reportingFigures,
} from "@/spaces/staff/core/components/op-report/weeklyModel";

/**
 * The shared frame of the weekly workspace: what screen this is, which week is
 * open, the four history-wide figures and the three perspectives.
 *
 * The week and the view live in the address (the page reads them from there),
 * so every control here only ASKS for another week or tab — it never keeps a
 * second copy of the answer.
 */
export default function WorkspaceHeader({
  weekInfo,
  currentWeek,
  history,
  now,
  reportType,
  onSelectType,
  onNavigateWeek,
  onGoToCurrentWeek,
}) {
  const { t, lang } = useI18n();
  const figures = reportingFigures(history, now);
  const isCurrent =
    weekInfo.week === currentWeek?.week && weekInfo.year === currentWeek?.year;
  const range = formatWeekRange(weekInfo.week, weekInfo.year, lang);

  const tabs = [
    { id: "standup", label: t("staff.weekly.tabs.standup"), icon: Mic },
    { id: "retro", label: t("staff.weekly.tabs.retro"), icon: RefreshCw },
    { id: "summary", label: t("staff.weekly.tabs.summary"), icon: BarChart3 },
  ];

  return (
    <header className="wk-header stf">
      <div className="wk-head-main">
        <div className="wk-head-copy">
          <h1 className="stf-title">{t("staff.weekly.title")}</h1>
          <p className="stf-sub">{t("staff.weekly.subtitle")}</p>
        </div>

        <div
          className="wk-week-nav"
          role="group"
          aria-label={t("staff.weekly.weekNavigator.label")}
        >
          <button
            type="button"
            className="wk-week-arrow"
            onClick={() => onNavigateWeek(-1)}
            aria-label={t("staff.weekly.weekNavigator.previous")}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <div className="wk-week-label">
            <span className="wk-week-num">
              {t("staff.weekly.weekNavigator.weekLabel", {
                week: weekInfo.week,
              })}
              <span className="wk-week-year">{weekInfo.year}</span>
            </span>
            <span className="wk-week-range">{range}</span>
          </div>
          <button
            type="button"
            className="wk-week-arrow"
            onClick={() => onNavigateWeek(1)}
            aria-label={t("staff.weekly.weekNavigator.next")}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          className="stf-btn sm wk-this-week"
          onClick={onGoToCurrentWeek}
          disabled={isCurrent}
        >
          <CalendarCheck size={15} aria-hidden="true" />
          {t("staff.weekly.weekNavigator.thisWeek")}
        </button>
      </div>

      <div
        className="wk-kpis"
        role="group"
        aria-label={t("staff.weekly.kpis.label")}
      >
        <div className="wk-kpi">
          <span className="wk-kpi-label">{t("staff.weekly.kpis.standupsShort")}</span>
          <Mic size={15} aria-hidden="true" />
          <b>{figures.standups}</b>
        </div>
        <div className="wk-kpi">
          <span className="wk-kpi-label">{t("staff.weekly.kpis.retrosShort")}</span>
          <RefreshCw size={15} aria-hidden="true" />
          <b>{figures.retros}</b>
        </div>
        <div className="wk-kpi">
          <span className="wk-kpi-label">{t("staff.weekly.kpis.blockersShort")}</span>
          <ShieldAlert size={15} aria-hidden="true" />
          <b>{figures.blockers}</b>
        </div>
        <div className="wk-kpi">
          <span className="wk-kpi-label">{t("staff.weekly.kpis.regularity")}</span>
          <BarChart3 size={15} aria-hidden="true" />
          <span className={`stf-tag wk-kpi-tag ${regularityTone(figures.standing)}`}>
            {t(`staff.weekly.regularity.${figures.standing}`)}
          </span>
        </div>
      </div>

      <AppTabs
        tabs={tabs}
        activeTab={reportType}
        onTabChange={onSelectType}
      />
    </header>
  );
}
