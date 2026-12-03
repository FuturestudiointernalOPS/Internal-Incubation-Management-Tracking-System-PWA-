"use client";

import { BookOpen, Check, Folder, Paperclip } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * One knowledge document in the grid. The open action and the selection
 * checkbox are siblings, never nested, so a click on one cannot trigger the
 * other and the markup stays valid.
 */
export default function DocumentCard({
  note,
  isSelected,
  onToggleSelected,
  onOpen,
}) {
  const { t } = useI18n();

  return (
    <div
      className={`card !p-5 text-left space-y-4 transition-all ${
        isSelected
          ? "border-[var(--brand-orange)]"
          : "border-[var(--border-primary)] hover:border-[var(--brand-orange)]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={onOpen}
          className="w-10 h-10 rounded-xl bg-brand-orange/10 flex items-center justify-center text-[var(--brand-orange)] shrink-0"
          aria-label={t("adminMisc.knowledge.selectNode")}
        >
          <BookOpen className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          {note.is_archived && (
            <span className="text-[10px] font-bold uppercase text-orange-500 bg-orange-500/10 px-1.5 py-0.5 rounded">
              {t("adminMisc.knowledge.archive")}
            </span>
          )}
          <label
            className="p-1 cursor-pointer"
            title={t("adminMisc.knowledge.selectDocument")}
          >
            <input
              type="checkbox"
              className="sr-only"
              checked={isSelected}
              onChange={onToggleSelected}
            />
            <span
              aria-hidden="true"
              className={`w-5 h-5 rounded border flex items-center justify-center ${
                isSelected
                  ? "bg-[var(--brand-orange)] border-[var(--brand-orange)] text-white"
                  : "border-[var(--border-primary)] text-transparent"
              }`}
            >
              <Check className="w-3.5 h-3.5" />
            </span>
          </label>
        </div>
      </div>

      <button type="button" onClick={onOpen} className="w-full text-left space-y-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold uppercase tracking-tight text-[var(--text-primary)] truncate">
            {note.title}
          </h3>
          <p className="text-[11px] font-medium text-[var(--text-secondary)] line-clamp-2 min-h-[2.5em]">
            {note.description}
          </p>
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] border-t border-[var(--border-primary)] pt-3">
          <span className="flex items-center gap-2">
            <Paperclip className="w-3.5 h-3.5" />
            <span>
              {t("adminMisc.knowledge.fileCount", {
                count: note.files?.length || 0,
              })}
            </span>
          </span>
          {note.folder_name && (
            <span className="flex items-center gap-1 truncate max-w-[50%]">
              <Folder className="w-3.5 h-3.5" />
              <span className="truncate">{note.folder_name}</span>
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
