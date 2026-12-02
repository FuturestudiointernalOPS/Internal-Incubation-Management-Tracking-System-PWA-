"use client";

import { FolderInput, Library } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import { useI18n } from "@/lib/i18n";
import DocumentCard from "./DocumentCard";

/**
 * The visible documents for one folder (or all), the selection bar and the
 * per-document cards.
 */
export default function DocumentGrid({
  title,
  notes,
  selectedIds,
  onToggleSelected,
  onOpen,
  onMoveSelected,
  onClearSelection,
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[var(--border-primary)] pb-4">
        <div className="flex items-center gap-3">
          <Library className="w-5 h-5 text-[var(--brand-orange)]" />
          <h2 className="text-lg font-bold uppercase tracking-tight text-[var(--text-primary)]">
            {title}
          </h2>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
          {notes.length}
        </span>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--brand-orange)]/40 bg-brand-orange/5 px-4 py-3">
          <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-primary)]">
            {t("adminMisc.knowledge.selectedCount", {
              count: selectedIds.length,
            })}
          </span>
          <div className="flex items-center gap-2">
            <AppButton size="sm" icon={FolderInput} onClick={onMoveSelected}>
              {t("adminMisc.knowledge.moveSelected")}
            </AppButton>
            <AppButton size="sm" variant="ghost" onClick={onClearSelection}>
              {t("common.cancel")}
            </AppButton>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {notes.map((note) => (
          <DocumentCard
            key={note.id}
            note={note}
            isSelected={selectedIds.includes(String(note.id))}
            onToggleSelected={() => onToggleSelected(note.id)}
            onOpen={() => onOpen(note)}
          />
        ))}
      </div>
    </div>
  );
}
