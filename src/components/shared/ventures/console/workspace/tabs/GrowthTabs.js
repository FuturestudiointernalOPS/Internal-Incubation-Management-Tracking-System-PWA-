"use client";

import { useI18n } from "@/lib/i18n";
import { useVenture } from "../VentureContext";

/** Roadmap progress — what the Venture is evaluated on, week to week. */
export function RoadmapReadinessCard() {
  const { t } = useI18n();
  const { investmentReadiness, cardStyle } = useVenture();
  const roadmapReadiness = investmentReadiness?.roadmap_readiness;
  if (!roadmapReadiness) return null;

  const rows = [
    { key: "journeys", label: t("venture.manager.irJourneys"), pct: roadmapReadiness.components.journeys },
    { key: "milestones", label: t("venture.manager.irMilestones"), pct: roadmapReadiness.components.milestones },
    { key: "tasks", label: t("venture.manager.irTasks"), pct: roadmapReadiness.components.tasks },
    { key: "deliverables", label: t("venture.manager.irDeliverables"), pct: roadmapReadiness.components.deliverables },
  ];

  return (
    <div className="rounded-xl p-5 border" style={cardStyle}>
      <div className="flex items-center justify-between mb-1">
        <h3 className="font-semibold">{t("venture.roadmapProgress.title")}</h3>
        <span className="text-2xl font-black" style={{ color: "var(--brand-orange)" }}>
          {roadmapReadiness.overall_percent}%
        </span>
      </div>
      <p className="text-xs mb-3" style={{ color: "var(--text-secondary)" }}>
        {t("venture.roadmapProgress.desc")}
      </p>
      <div className="space-y-2">
        {rows.map((row) => (
          <div key={row.key}>
            <div className="flex justify-between text-xs mb-0.5">
              <span>{row.label}</span>
              <span style={{ color: "var(--text-secondary)" }}>
                {row.pct === null ? "—" : `${row.pct}%`}
              </span>
            </div>
            {row.pct !== null && (
              <div className="w-full h-1.5 rounded-full" style={{ backgroundColor: "var(--surface-3)" }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(row.pct, 100)}%`, backgroundColor: "var(--progress-fill)" }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
      {roadmapReadiness.counts && (
        <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
          <div>
            <span className="font-bold">
              {roadmapReadiness.counts.milestones.completed}/{roadmapReadiness.counts.milestones.total}
            </span>{" "}
            {t("venture.manager.irMilestonesDone")}
          </div>
          <div>
            <span className="font-bold">
              {roadmapReadiness.counts.tasks.completed}/{roadmapReadiness.counts.tasks.total}
            </span>{" "}
            {t("venture.manager.irTasksDone")}
          </div>
        </div>
      )}
    </div>
  );
}
