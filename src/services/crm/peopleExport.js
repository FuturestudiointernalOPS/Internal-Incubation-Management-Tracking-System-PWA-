/**
 * Export of the People list (SERVICE layer): the current view — its filters —
 * with its visible columns, to Excel, recorded in `audit_log`.
 *
 * The columns are the People list's own (`PEOPLE_EXPORT_COLUMNS` keys match
 * `peopleColumns`); the screen sends which are visible and their translated
 * headers, the server decides the values. Unknown keys are ignored.
 */
import { listAllPeople } from "@/services/crm/peopleDirectory";
import { buildAuditedExcelExport } from "@/services/exports/excel";

const day = (value) => (value ? new Date(value).toISOString().slice(0, 10) : null);

/** Every exportable column: key → the cell value for one person row. */
export const PEOPLE_EXPORT_COLUMNS = {
  name: (person) => person.name || person.email || person.cid,
  email: (person) => [person.email, person.phone].filter(Boolean).join(", ") || null,
  whatsapp: (person) => (person.whatsapp?.allowed ? person.whatsapp.number : null),
  cameFrom: (person) =>
    person.cameFrom ? [person.cameFrom.label || person.cameFrom.kind, day(person.cameFrom.at)].filter(Boolean).join(" · ") : null,
  contexts: (person) =>
    (person.contexts || []).map((context) => `${context.label || context.contextId || ""} (${context.kind})`.trim()).join(", ") || null,
  lists: (person) => (person.lists || []).map((list) => list.listName).filter(Boolean).join(", ") || null,
  joinedAt: (person) => day(person.joinedAt),
};

/** The requested columns, whitelisted and labelled (a missing label falls back to the key). */
export function resolveExportColumns(requested) {
  const columns = [];
  const seen = new Set();
  for (const item of Array.isArray(requested) ? requested : []) {
    const key = String(item?.key || "");
    if (!PEOPLE_EXPORT_COLUMNS[key] || seen.has(key)) continue;
    seen.add(key);
    const label = String(item?.label || key).slice(0, 80);
    columns.push({ key, label, value: PEOPLE_EXPORT_COLUMNS[key] });
  }
  return columns;
}

export async function exportPeople(filters, requestedColumns, actor) {
  const columns = resolveExportColumns(requestedColumns);
  if (columns.length === 0) return { error: "crm.people.export.noColumns" };
  const rows = await listAllPeople(filters);
  return buildAuditedExcelExport({
    sheet: "People",
    filenameBase: "people",
    columns,
    rows,
    actor,
    entityType: "crm_people",
    entityId: "people",
    metadata: { filters },
  });
}
