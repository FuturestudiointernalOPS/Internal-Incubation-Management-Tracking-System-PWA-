"use client";

import { formatLocaleDate } from "@/lib/constants";
import { timelineEventLabel } from "@/lib/crm/timelineLabels";
import { MODULE_COLORS, MODULE_LABELS } from "./constants";

/** Events → { year: events[] } plus the years, newest first. */
export function groupEventsByYear(events) {
  const byYear = {};
  for (const event of events || []) {
    const year = new Date(event.created_at).getFullYear();
    (byYear[year] ||= []).push(event);
  }
  return { byYear, years: Object.keys(byYear).sort((first, second) => second - first) };
}

/**
 * A person's timeline events, grouped by year — the one rendering shared by the
 * full record's Timeline tab, the timeline page and the person pop-up's
 * Journey. Each event reads its readable label (`timelineEventLabel`), the
 * recorded description underneath when it says more, its module and its date.
 * Callers keep their own empty state.
 */
export default function TimelineEventList({ events, t, lang }) {
  const { byYear, years } = groupEventsByYear(events);
  return (
    <div className="space-y-6">
      {years.map((year) => (
        <div key={year}>
          <div className="flex items-center gap-3 mb-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--brand-orange)]" />
            <h3 className="text-xs font-black uppercase tracking-widest text-[var(--brand-orange)]">{year}</h3>
          </div>
          <div className="space-y-1.5 pl-5 border-l-2 border-[var(--border-primary)]">
            {byYear[year].map((event) => {
              const label = timelineEventLabel(event, t);
              return (
                <div key={event.id} className="relative pl-5 pb-3">
                  <div className="absolute left-[-23px] top-1.5 w-2 h-2 rounded-full bg-[var(--border-primary)] border-2 border-primary" />
                  <div className="bg-primary border border-[var(--border-primary)] rounded-xl p-3">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold">{label}</p>
                      {event.context_module && (
                        <span className={`shrink-0 text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full border ${MODULE_COLORS[event.context_module] || MODULE_COLORS.system}`}>
                          {t(MODULE_LABELS[event.context_module] || "") || event.context_module}
                        </span>
                      )}
                    </div>
                    {event.description && event.description !== label && (
                      <p className="text-xs text-[var(--text-secondary)] mt-1 whitespace-pre-line">{event.description}</p>
                    )}
                    <p className="text-[10px] text-[var(--text-secondary)] mt-1">
                      {formatLocaleDate(event.created_at, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }, lang)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
