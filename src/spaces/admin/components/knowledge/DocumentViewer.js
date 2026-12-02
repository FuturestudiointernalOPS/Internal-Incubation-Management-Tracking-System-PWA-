"use client";

import {
  Archive, BookOpen, Edit3, FolderInput, RotateCcw, Trash2, X,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** The open document: its toolbar and the PDF viewer. */
export default function DocumentViewer({
  note,
  activeFileUrl,
  onMove,
  onEdit,
  onArchiveToggle,
  onDelete,
  onClose,
}) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-secondary p-6 rounded-2xl border border-[var(--border-primary)]">
        <div className="flex items-center gap-4">
          <BookOpen className="w-6 h-6 text-[var(--brand-orange)]" />
          <div>
            <h2 className="text-xl font-black text-[var(--text-primary)] uppercase tracking-tight">
              {note.title}
            </h2>
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] mt-0.5">
              {note.description}
              {note.folder_name ? ` · ${note.folder_name}` : ""}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onMove}
            title={t("adminMisc.knowledge.moveTo")}
            aria-label={t("adminMisc.knowledge.moveTo")}
            className="p-2 hover:text-[var(--brand-orange)] transition-colors"
          >
            <FolderInput className="w-5 h-5" />
          </button>
          <button
            onClick={onEdit}
            className="p-2 hover:text-[var(--brand-orange)] transition-colors"
          >
            <Edit3 className="w-5 h-5" />
          </button>
          <button
            onClick={onArchiveToggle}
            className="p-2 hover:text-orange-500 transition-colors"
          >
            {note.is_archived ? (
              <RotateCcw className="w-5 h-5" />
            ) : (
              <Archive className="w-5 h-5" />
            )}
          </button>
          <button
            onClick={onDelete}
            className="p-2 hover:text-rose-500 transition-colors"
          >
            <Trash2 className="w-5 h-5" />
          </button>
          <div className="w-px h-6 bg-[var(--border-primary)] mx-2 self-center" />
          <button onClick={onClose} className="p-2">
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>
      <div className="card !p-0 h-[800px] overflow-hidden rounded-3xl border-[var(--border-primary)]">
        <iframe
          src={`${activeFileUrl}#toolbar=0`}
          className="w-full h-full"
          title={t("adminMisc.knowledge.viewer")}
        />
      </div>
    </div>
  );
}
