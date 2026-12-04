"use client";

import { ChevronRight, Rocket } from "lucide-react";
import { useI18n } from "@/lib/i18n";

// The same vocabulary and the same look as the Super Admin's Ventures list
// (src/app/admin/ventures/page.js), so a Venture reads identically in both.
const VENTURE_STAGES = {
  idea: { label: "vadmin.list.stageIdea", color: "text-blue-400 bg-blue-500/10" },
  validation: { label: "vadmin.list.stageValidation", color: "text-purple-400 bg-purple-500/10" },
  early_traction: { label: "vadmin.list.stageEarlyTraction", color: "text-amber-400 bg-amber-500/10" },
  growth: { label: "vadmin.list.stageGrowth", color: "text-emerald-400 bg-emerald-500/10" },
  scaling: { label: "vadmin.list.stageScaling", color: "text-[var(--brand-orange)] bg-brand-orange/10" },
};

const STATUS_CONFIG = {
  prospect: { label: "status.prospect", color: "text-sky-400 bg-sky-500/10", dot: "bg-sky-400" },
  active: { label: "status.active", color: "text-emerald-400 bg-emerald-500/10", dot: "bg-emerald-400" },
  pending: { label: "status.pending", color: "text-amber-400 bg-amber-500/10", dot: "bg-amber-400" },
  paused: { label: "status.paused", color: "text-amber-400 bg-amber-500/10", dot: "bg-amber-400" },
  graduated: { label: "status.graduated", color: "text-purple-400 bg-purple-500/10", dot: "bg-purple-400" },
  archived: { label: "status.archived", color: "text-slate-400 bg-slate-500/10", dot: "bg-slate-400" },
};

/**
 * A Venture portfolio as a table: identity, industry, stage, status, Data Room
 * readiness, members and creation date, one row per Venture.
 *
 * Presentation only — the caller hands the rows (already scoped by the API) and
 * says where a row opens. A row whose readiness was not read (`readiness_known`
 * false) shows a dash rather than claiming "no required documents".
 */
export default function VenturePortfolioTable({ ventures, onOpen }) {
  const { t } = useI18n();

  const stageConfig = (stage) => VENTURE_STAGES[stage] || VENTURE_STAGES.idea;
  const statusConfig = (status) => STATUS_CONFIG[status] || STATUS_CONFIG.active;

  const readinessConfig = (venture) => {
    if (venture.is_ready) {
      return { label: t("vadmin.list.ready"), cls: "bg-emerald-500/10 text-emerald-400" };
    }
    if (venture.readiness_percent != null) {
      return {
        label: `${t("vadmin.list.notReady")} · ${venture.readiness_percent}%`,
        cls: "bg-rose-500/10 text-rose-400",
      };
    }
    if (venture.readiness_known === false) return null;
    return {
      label: t("vadmin.list.readinessUndefined"),
      cls: "bg-slate-500/10 text-slate-400",
      hint: t("vadmin.list.readinessUndefinedHint"),
    };
  };

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--border-primary)] text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
              <th className="text-left px-5 py-3">{t("vadmin.list.venture")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.industry")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.stage")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.status")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.readiness")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.members")}</th>
              <th className="text-left px-5 py-3">{t("vadmin.list.created")}</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {ventures.map((venture) => {
              const stage = stageConfig(venture.business_stage);
              const status = statusConfig(venture.status);
              const readiness = readinessConfig(venture);
              const hasCounts = venture.founder_count != null || venture.member_count != null;
              const members =
                (parseInt(venture.founder_count) || 0) + (parseInt(venture.member_count) || 0);
              const name = venture.company_name || venture.name || venture.venture_id;
              return (
                <tr
                  key={venture.venture_id}
                  onClick={() => onOpen(venture)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") onOpen(venture);
                  }}
                  tabIndex={0}
                  className="border-b border-divider/50 cursor-pointer hover:bg-tertiary/50 transition-all group"
                >
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      {venture.logo_url ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={venture.logo_url}
                          alt={name || ""}
                          className="w-8 h-8 rounded-lg object-contain bg-[var(--surface-1)] border border-[var(--border-primary)] p-0.5 group-hover:scale-110 transition-transform shrink-0"
                        />
                      ) : (
                        <div className="p-2 rounded-lg bg-brand-orange/10 text-[var(--brand-orange)] group-hover:scale-110 transition-transform shrink-0">
                          <Rocket className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-bold text-[var(--text-primary)]">{name}</p>
                        <p className="text-[10px] text-slate-500 font-medium">{venture.venture_id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3">
                    {venture.industry ? (
                      <span className="text-[9px] font-black uppercase px-2 py-1 rounded bg-slate-500/10 text-slate-400">
                        {venture.industry}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-5 py-3">
                    <span className={`text-[9px] font-black uppercase px-2 py-1 rounded ${stage.color}`}>
                      {t(stage.label)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <span className={`inline-flex items-center gap-1.5 text-[9px] font-black uppercase px-2 py-1 rounded ${status.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${status.dot || "bg-current"}`} />
                      {t(status.label)}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    {readiness ? (
                      <span
                        title={readiness.hint || t("vadmin.list.readinessHint")}
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[9px] font-black uppercase px-2 py-1 rounded ${readiness.cls}`}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {readiness.label}
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-[11px] text-slate-400 font-medium">
                    {hasCounts ? t("vadmin.list.membersCount", { count: members }) : "—"}
                  </td>
                  <td className="px-5 py-3 text-[11px] text-slate-400 font-medium">
                    {venture.created_at ? new Date(venture.created_at).toLocaleDateString() : "—"}
                  </td>
                  <td className="px-5 py-3 text-right whitespace-nowrap">
                    <ChevronRight className="w-4 h-4 text-slate-600 inline group-hover:text-[var(--brand-orange)] transition-colors" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
