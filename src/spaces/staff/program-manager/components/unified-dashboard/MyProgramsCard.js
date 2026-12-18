"use client";

import { Briefcase } from "lucide-react";

/**
 * MY PROGRAMMES — the rich cards: status, name, description and how far the
 * programme has got along its journey (`completion_index`, the same figure as the
 * programme list and the programme page). KPIs have their own card.
 */
export default function MyProgramsCard({
  t,
  programs,
  fetching,
  onViewAll,
  onOpenProgram,
}) {
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Briefcase className="w-4 h-4 text-emerald-400" />
          <span className="text-[11px] font-bold uppercase tracking-wide text-[var(--text-primary)]">
            {t("dashboard.myPrograms", "Mes Programmes")}
          </span>
          <span className="text-[10px] font-bold text-[var(--text-secondary)]">
            ({programs?.length || 0})
          </span>
        </div>
        <button
          onClick={onViewAll}
          className="text-[10px] font-bold text-[var(--brand-orange)] uppercase tracking-wide hover:underline"
        >
          {t("common.viewAll", "Voir Tout")}
        </button>
      </div>
      {fetching ? (
        <div className="flex items-center justify-center py-8">
          <div
            className="w-5 h-5 border-2 border-t-[var(--brand-orange)] rounded-full animate-spin"
            style={{
              borderColor: "rgba(255,102,0,0.1)",
              borderTopColor: "var(--brand-orange)",
            }}
          />
        </div>
      ) : programs?.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)] py-6 text-center">
          {t("dashboard.noPrograms", "Aucun programme")}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {programs?.slice(0, 4).map((program) => {
            // null = the sessions could not be read: say so rather than show 0.
            const known = program.completion_index != null;
            const progress = known ? Number(program.completion_index) || 0 : 0;
            return (
              <div
                key={program.id}
                onClick={() => onOpenProgram(program)}
                className="p-4 rounded-xl bg-primary border border-[var(--border-primary)] hover:border-emerald-500/30 transition-all cursor-pointer group"
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <Briefcase className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-500">
                    {program.status || "Active"}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-[var(--text-primary)] truncate group-hover:text-emerald-400 transition-colors">
                  {program.name}
                </p>
                {program.description && (
                  <p className="text-sm text-[var(--text-secondary)] mt-1 line-clamp-2">
                    {program.description}
                  </p>
                )}
                <div className="mt-3 space-y-1">
                  <div className="flex justify-between items-end">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
                      {t("pm.journeyProgress")}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400">
                      {known ? `${Math.round(progress)}%` : "—"}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[var(--bg-tertiary)] rounded-full overflow-hidden border border-[var(--border-primary)]">
                    <div
                      className="h-full bg-[var(--progress-fill)] rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
