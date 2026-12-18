"use client";

/**
 * The filter bar above the People list (modelled on WorkItemsFilterBar):
 * search, came from (a call), not selected, programme, context, next contact
 * due, and the saved views — two built in, the rest CRM segments of type
 * "person" that anyone with crm.create can save from the current filters.
 */
import { Search, Save } from "lucide-react";
import AppSelect from "@/components/ui/AppSelect";
import AppButton from "@/components/ui/AppButton";
import { PEOPLE_CONTEXTS } from "@/lib/crm/peopleFilters";

export const BUILT_IN_VIEWS = [
  { id: "builtin:not-selected", labelKey: "crm.people.views.notSelected", filters: { notSelected: true } },
  { id: "builtin:next-due", labelKey: "crm.people.views.nextDueWeek", filters: { nextDue: "week" } },
];

export default function PeopleFilterBar({ t, filters, onChange, options, savedViews, viewId, onPickView, onSaveView, canSave }) {
  const set = (changes) => onChange({ ...filters, ...changes });
  const viewOptions = [
    ...BUILT_IN_VIEWS.map((view) => ({ value: view.id, label: t(view.labelKey) })),
    ...savedViews.map((segment) => ({ value: segment.id, label: segment.name })),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
          <input
            value={filters.q || ""}
            onChange={(event) => set({ q: event.target.value })}
            placeholder={t("crm.directory.searchPlaceholder")}
            aria-label={t("crm.directory.searchPlaceholder")}
            className="w-full bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--brand-orange)]"
          />
        </div>
        <AppSelect
          label={t("crm.people.views.label")}
          value={viewId || ""}
          onChange={(event) => onPickView(event.target.value)}
          placeholder={t("crm.people.views.none")}
          options={viewOptions}
        />
        {canSave && (
          <AppButton size="sm" variant="secondary" icon={Save} onClick={onSaveView}>
            {t("crm.people.views.save")}
          </AppButton>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <AppSelect
          label={t("crm.people.filters.cameFrom")}
          value={filters.runId ? String(filters.runId) : ""}
          onChange={(event) => set({ runId: event.target.value ? parseInt(event.target.value) : undefined })}
          placeholder={t("crm.people.filters.any")}
          options={(options.runs || []).map((run) => ({ value: String(run.id), label: run.name }))}
        />
        <AppSelect
          label={t("crm.people.filters.selection")}
          value={filters.notSelected ? "true" : ""}
          onChange={(event) => set({ notSelected: event.target.value === "true" || undefined })}
          placeholder={t("crm.people.filters.any")}
          options={[{ value: "true", label: t("crm.people.filters.notSelected") }]}
        />
        <AppSelect
          label={t("crm.people.filters.program")}
          value={filters.programId || ""}
          onChange={(event) => set({ programId: event.target.value || undefined })}
          placeholder={t("crm.people.filters.any")}
          options={(options.programs || []).map((program) => ({ value: program.id, label: program.name }))}
        />
        <AppSelect
          label={t("crm.people.filters.context")}
          value={filters.context || ""}
          onChange={(event) => set({ context: event.target.value || undefined })}
          placeholder={t("crm.people.filters.any")}
          options={PEOPLE_CONTEXTS.map((context) => ({ value: context, label: t(`crm.people.contexts.${context}`) }))}
        />
        <AppSelect
          label={t("crm.people.filters.nextDue")}
          value={filters.nextDue || ""}
          onChange={(event) => set({ nextDue: event.target.value || undefined })}
          placeholder={t("crm.people.filters.any")}
          options={[{ value: "week", label: t("crm.people.filters.nextDueValues.week") }]}
        />
      </div>
    </div>
  );
}
