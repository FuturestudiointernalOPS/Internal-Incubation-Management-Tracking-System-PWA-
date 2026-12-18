"use client";

import { ChevronDown, Clock } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export { WeekCard } from "@/components/shared/calendar/WeekCard";
// Shared with the admin dashboard, so it lives outside the staff space.
export { default as NeedsYouCard } from "@/components/shared/dashboard/NeedsYouCard";

const ACTIVITY_KEYS = {
  task_completed: "staffMisc.front.activity.task_completed",
  blocker_resolved: "staffMisc.front.activity.blocker_resolved",
  task_assigned: "staffMisc.front.activity.task_assigned",
  assigned: "staffMisc.front.activity.assigned",
};

/** Recent activity and the week-by-week report record, folded away until asked for. */
export function HistoryFold({ activity, record }) {
  const { t, lang } = useI18n();
  return (
    <div className="stf-card">
      <details className="stf-fold nb" open>
        <summary>
          <span className="stf-fold-title">
            <Clock size={15} />
            {t("staffMisc.front.dashboard.historyTitle")}
          </span>
          <ChevronDown size={15} className="stf-fold-chev" aria-hidden="true" />
        </summary>
        <div className="stf-fold-body">
          <p className="stf-k" style={{ margin: "4px 0 6px" }}>{t("staffMisc.front.sectionA.recent")}</p>
          {activity.length === 0 ? (
            <div className="stf-empty-line">{t("staffMisc.front.sectionA.noActivity")}</div>
          ) : (
            activity.slice(0, 6).map((entry, index) => (
              <div key={`${entry.action}-${entry.timestamp}-${index}`} className="stf-row">
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 13 }}>{ACTIVITY_KEYS[entry.action] ? t(ACTIVITY_KEYS[entry.action]) : String(entry.action || "").replace(/_/g, " ")}</b>
                  <div className="sec">{entry.description}</div>
                  {entry.by_name && (
                    <div style={{ fontSize: 12, fontWeight: 700, color: "var(--brand-orange)" }}>
                      {t("common.assignedBy", { name: entry.by_name })}
                      {entry.project_name ? (
                        <span className="sec" style={{ fontWeight: 400 }}> · {t("common.inProject", { name: entry.project_name })}</span>
                      ) : null}
                    </div>
                  )}
                </div>
                <span className="mo">{entry.timestamp ? new Date(entry.timestamp).toLocaleDateString(lang) : ""}</span>
              </div>
            ))
          )}
          <p className="stf-k" style={{ margin: "16px 0 6px" }}>{t("staffMisc.front.dashboard.reportHistory")}</p>
          <div className="stf-tw d2t">
            <table>
              <thead>
                <tr>
                  <th>{t("staffMisc.front.sectionC.week")}</th>
                  <th className="c">{t("reports.mondayStandup")}</th>
                  <th className="c">{t("reports.fridayRetro")}</th>
                  <th className="c">{t("staffMisc.front.sectionC.blockers")}</th>
                </tr>
              </thead>
              <tbody>
                {record.map((week, index) => {
                  const current = index === record.length - 1;
                  return (
                    <tr key={`${week.year}-${week.week}`}>
                      <td><b style={{ fontSize: 12 }}>{t("staffMisc.front.dashboard.weekLabel", { week: week.week, year: week.year })}</b></td>
                      <td className="c">{week.standup ? <span className="stf-tag g">{t("status.submitted")}</span> : <span className={`stf-tag ${current ? "o" : "r"}`}>{current ? t("staffMisc.front.dashboard.toDo") : t("staffMisc.front.sectionC.missing")}</span>}</td>
                      <td className="c">{week.retro ? <span className="stf-tag g">{t("status.submitted")}</span> : <span className={`stf-tag ${current ? "" : "r"}`}>{current ? t("staffMisc.front.sectionC.upcoming") : t("staffMisc.front.sectionC.missing")}</span>}</td>
                      <td className="c">{week.blockers}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </details>
    </div>
  );
}
