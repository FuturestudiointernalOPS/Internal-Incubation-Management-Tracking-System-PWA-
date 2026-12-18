"use client";

/**
 * The visible half of `useCrmArchive`: the Active / Archived switch above a
 * CRM list, and the per-row Archive · Restore · Delete buttons. Delete only
 * ever appears on an archived record.
 */
import { Archive, RotateCcw, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const SWITCH_BUTTON = "px-3 py-1.5 text-xs font-semibold uppercase tracking-wide rounded-lg";

export function CrmArchivedToggle({ showArchived, onChange }) {
  const { t } = useI18n();
  const option = (archived, label) => (
    <button
      type="button"
      aria-pressed={showArchived === archived}
      onClick={() => onChange(archived)}
      className={`${SWITCH_BUTTON} ${showArchived === archived ? "bg-[var(--surface-3)] text-[var(--text-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--surface-2)]"}`}
    >
      {t(label)}
    </button>
  );
  return (
    <div role="group" aria-label={t("crm.archive.view")} className="inline-flex gap-1 p-1 rounded-xl border border-[var(--border-primary)]">
      {option(false, "crm.archive.active")}
      {option(true, "crm.archive.archived")}
    </div>
  );
}

const ICON_BUTTON = "p-1.5 rounded hover:bg-[var(--surface-3)]";

export function CrmArchiveActions({ row, archived, canArchive, canDelete, archive }) {
  const { t } = useI18n();
  const name = row.name ?? row.title ?? "";
  if (!archived) {
    return canArchive ? (
      <button onClick={() => archive.archive(row)} aria-label={`${t("crm.archive.archiveAction")} — ${name}`} title={t("crm.archive.archiveAction")} className={`${ICON_BUTTON} text-[var(--text-secondary)]`}>
        <Archive className="w-4 h-4" />
      </button>
    ) : null;
  }
  return (
    <>
      {canArchive && (
        <button onClick={() => archive.restore(row)} aria-label={`${t("crm.archive.restoreAction")} — ${name}`} title={t("crm.archive.restoreAction")} className={`${ICON_BUTTON} text-emerald-500`}>
          <RotateCcw className="w-4 h-4" />
        </button>
      )}
      {canDelete && (
        <button onClick={() => archive.remove(row)} aria-label={`${t("crm.archive.deleteAction")} — ${name}`} title={t("crm.archive.deleteAction")} className={`${ICON_BUTTON} text-red-500`}>
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </>
  );
}
