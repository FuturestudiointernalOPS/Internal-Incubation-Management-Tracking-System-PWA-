"use client";

import { ChevronRight, Layers, Rocket } from "lucide-react";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n";
import { programStatusLabel } from "./constants";

/**
 * The active-programmes list: each row opening the programme, or its empty
 * state.
 *
 * It holds the whole row on its own since the recent-activity feed was removed:
 * the rows are wider, so a programme's name is no longer truncated.
 */
export function ActiveProgramsCard({ programs, loading, lang, onOpen, onViewAll }) {
  const { t } = useI18n();
  return (
    <div className="card">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest flex items-center gap-2">
          <Layers className="w-4 h-4 text-emerald-500" />{" "}
          {t("admin.activePrograms")}
        </h4>
        <button
          onClick={onViewAll}
          className="text-[10px] font-bold text-[var(--brand-orange)] uppercase hover:underline"
        >
          {t("common.viewAll")}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          <TableSkeleton rows={3} />
        ) : programs.length > 0 ? (
          programs.map((program, _i) => (
            <div
              key={program.id}
              onClick={() => onOpen(program)}
              className="flex items-center gap-4 p-3 rounded-lg hover:bg-tertiary transition-all cursor-pointer group border border-transparent hover:border-[var(--border-primary)]"
            >
              <div className="w-8 h-8 rounded-lg bg-primary border border-[var(--border-primary)] flex items-center justify-center text-[var(--brand-orange)] group-hover:scale-110 transition-transform">
                <Rocket className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-[var(--text-primary)] uppercase tracking-wide truncate">
                  {program.name}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] font-bold text-emerald-500 uppercase px-1.5 py-0.5 bg-emerald-500/10 rounded">
                    {programStatusLabel(t, program.status)}
                  </span>
                  <span className="text-[10px] font-medium text-[var(--text-secondary)] uppercase">
                    {new Date(program.created_at).toLocaleDateString(lang)}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-3 h-3 text-[var(--border-primary)]" />
            </div>
          ))
        ) : (
          <p className="col-span-full text-sm text-[var(--text-secondary)] py-8 text-center">
            {t("common.noResults")}
          </p>
        )}
      </div>
    </div>
  );
}