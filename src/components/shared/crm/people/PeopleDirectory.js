"use client";

/**
 * THE PEOPLE LIST — one row per person, whatever they came through, read from
 * GET /api/crm/people (server-side pages, so 600+ people load in one query).
 *
 * Filters and saved views share one shape (`@/lib/crm/peopleFilters`); a saved
 * view is a CRM segment of type "person". Opening a person goes through
 * `onOpen(cid)`, so the page decides between the full record and a pop-up.
 */
import { useMemo, useState } from "react";
import { Users, UserPlus, Download } from "lucide-react";
import AppTable from "@/components/ui/AppTable";
import AppPagination from "@/components/ui/AppPagination";
import AppButton from "@/components/ui/AppButton";
import SectionHead from "@/components/ui/SectionHead";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import { useCrmCapabilities } from "@/components/shared/crm/useCrmCapabilities";
import { conditionsFromFilters, filtersFromConditions, peopleQueryString } from "@/lib/crm/peopleFilters";
import PeopleFilterBar, { BUILT_IN_VIEWS } from "./PeopleFilterBar";
import AddPersonModal from "./AddPersonModal";
import { peopleColumns } from "./peopleColumns";

const PER_PAGE = 25;
const NO_PEOPLE = { people: [], total: 0 };
const NO_OPTIONS = { runs: [], programs: [] };

export default function PeopleDirectory({ onOpen, toolbar = null }) {
  const { t } = useI18n();
  const { prompt, alert } = useDialogs();
  const { holds, can } = useCrmCapabilities();
  const [filters, setFilters] = useState({});
  const [viewId, setViewId] = useState("");
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);
  const [exporting, setExporting] = useState(false);

  const query = useMemo(() => peopleQueryString(filters, page, PER_PAGE), [filters, page]);
  const { data, loading, refresh } = useApi(`/api/crm/people?${query}`, { defaultValue: NO_PEOPLE, deps: [query] });
  const { data: options } = useApi("/api/crm/people?options=1", { defaultValue: NO_OPTIONS });
  const { data: savedViews, refresh: refreshViews } = useApi("/api/crm/segments?entity_type=person", {
    defaultValue: [],
    transform: (body) => body?.segments || [],
  });

  const changeFilters = (next) => { setFilters(next); setViewId(""); setPage(1); };

  function pickView(id) {
    setViewId(id);
    setPage(1);
    const builtIn = BUILT_IN_VIEWS.find((view) => view.id === id);
    const saved = savedViews.find((segment) => segment.id === id);
    setFilters(builtIn ? builtIn.filters : saved ? filtersFromConditions(saved.conditions) : {});
  }

  async function saveView() {
    const name = await prompt({ message: t("crm.people.views.saveName"), required: true });
    if (!name) return;
    const response = await fetch("/api/crm/segments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, entity_type: "person", conditions: conditionsFromFilters(filters) }),
    });
    const body = await response.json().catch(() => ({}));
    if (!body.success) return void (await alert({ message: t(body.error || "errors.somethingWrong") }));
    await refreshViews();
    setViewId(body.segment?.id || "");
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / PER_PAGE));
  const columns = peopleColumns({ t, onOpen: (row) => onOpen(row.cid) });

  // Export the current view (its filters) with the visible columns, to Excel.
  async function exportView() {
    setExporting(true);
    try {
      const response = await fetch(`/api/crm/people/export?${peopleQueryString(filters)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ columns: columns.map((column) => ({ key: column.key, label: column.label })) }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        await alert({ message: t(body.error || "errors.somethingWrong") });
        return;
      }
      const match = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") || "");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = match ? match[1] : "people.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      await alert({ message: t("errors.somethingWrong") });
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHead
        icon={Users}
        title={t("crm.directory.title")}
        subtitle={t("crm.people.directorySubtitle", { count: data.total || 0 })}
        action={
          <div className="flex flex-wrap gap-2">
            {toolbar}
            <AppButton variant="secondary" icon={Download} onClick={exportView} loading={exporting} disabled={!data.total}>
              {t("crm.people.export.button")}
            </AppButton>
            {holds("contacts", "create") && (
              <AppButton icon={UserPlus} onClick={() => setAdding(true)}>{t("crm.people.addPerson.button")}</AppButton>
            )}
          </div>
        }
      />
      <PeopleFilterBar
        t={t}
        filters={filters}
        onChange={changeFilters}
        options={options}
        savedViews={savedViews}
        viewId={viewId}
        onPickView={pickView}
        onSaveView={saveView}
        canSave={can("create")}
      />
      <AppTable columns={columns} data={data.people || []} loading={loading} emptyMessage={t("crm.contacts.noContactsFound")} />
      <AppPagination currentPage={Math.min(page, totalPages)} totalPages={totalPages} onPageChange={setPage} />
      {adding && (
        <AddPersonModal
          t={t}
          onClose={() => setAdding(false)}
          onOpenExisting={(cid) => { setAdding(false); onOpen(cid); }}
          onAdded={async () => { setAdding(false); await refresh(); }}
        />
      )}
    </div>
  );
}
