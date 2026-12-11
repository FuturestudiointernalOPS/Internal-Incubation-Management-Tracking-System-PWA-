"use client";

import { AlertCircle } from "lucide-react";
import AppModal from "@/components/ui/AppModal";
import { useI18n } from "@/lib/i18n";
import { formatLabel } from "@/lib/constants";

/**
 * The details of one Gantt row: what it is, its dates and state, and — when the
 * red "!" shows — why it is overdue (its due date has passed and it is not done).
 */
export default function GanttRowDetails({ row, rows, overdue, toMs, locale, onClose }) {
  const { t } = useI18n();
  return (
    <AppModal isOpen={Boolean(row)} onClose={onClose} title={row?.title || ""}>
      {row && (() => {
        const fmt = (value) => {
          const ms = toMs(value);
          return ms == null
            ? t("venture.timeline.details.notSet")
            : new Date(ms).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
        };
        const camel = String(row.status || "").replace(/_([a-z])/g, (_match, letter) => letter.toUpperCase());
        const translated = camel ? t(`status.${camel}`) : "";
        const statusText = !camel ? "—" : translated === `status.${camel}` ? formatLabel(row.status) : translated;
        const parent = row.parent_id ? rows.find((candidate) => candidate.id === row.parent_id) : null;
        const isOverdue = overdue.some((overdueItem) => overdueItem.id === row.id);
        const facts = [
          [t("venture.timeline.details.type"), t(`venture.timeline.types.${row.type}`)],
          [t("venture.timeline.details.status"), statusText],
          [t("venture.timeline.details.progress"), `${row.progress || 0}%`],
          [t("venture.timeline.details.start"), fmt(row.start_date)],
          [t("venture.timeline.details.due"), fmt(row.end_date)],
          ...(parent ? [[t("venture.timeline.details.milestone"), parent.title]] : []),
        ];
        return (
          <div className="space-y-4">
            {isOverdue && (
              <div className="flex gap-2 p-3 rounded-xl bg-rose-500/5 border border-rose-500/20">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-rose-400">{t("venture.timeline.details.overdueTitle")}</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {t("venture.timeline.details.overdueBody", { date: fmt(row.end_date), progress: row.progress || 0 })}
                  </p>
                </div>
              </div>
            )}
            <dl className="grid grid-cols-2 gap-3">
              {facts.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-[9px] font-black uppercase tracking-widest text-slate-500">{label}</dt>
                  <dd className="text-sm text-[var(--text-primary)] mt-0.5">{value}</dd>
                </div>
              ))}
            </dl>
            <div>
              <div className="w-full bg-tertiary rounded-full h-1.5 overflow-hidden">
                <div className="h-full rounded-full bg-[var(--progress-fill)]" style={{ width: `${Math.min(row.progress || 0, 100)}%` }} />
              </div>
            </div>
          </div>
        );
      })()}
    </AppModal>
  );
}
