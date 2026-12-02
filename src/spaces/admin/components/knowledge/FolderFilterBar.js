"use client";

import { Edit3, Folder, FolderInput, Search, Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ALL_FOLDERS } from "./lib";

/**
 * Folder filters, directly under the library actions. A folder chip carries the
 * actions that apply to it (rename, move its contents, delete) only while it is
 * the selected folder, so the actions cannot be mistaken for another folder's.
 */
export default function FolderFilterBar({
  folders,
  totalDocuments,
  activeFolderId,
  search,
  onSelectFolder,
  onRenameFolder,
  onMergeFolder,
  onDeleteFolder,
  onSearchChange,
}) {
  const { t } = useI18n();

  const chipClass = (active) =>
    `flex items-center gap-1 rounded-full border transition-all ${
      active
        ? "border-[var(--brand-orange)] bg-brand-orange/10"
        : "border-[var(--border-primary)] hover:border-[var(--brand-orange)]"
    }`;

  const chipTextClass = (active) =>
    `flex items-center gap-2 pl-3 pr-3 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
      active ? "text-[var(--brand-orange)]" : "text-[var(--text-secondary)]"
    }`;

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-primary)] pb-4">
      <button
        type="button"
        onClick={() => onSelectFolder(ALL_FOLDERS)}
        className={chipClass(activeFolderId === ALL_FOLDERS)}
      >
        <span className={chipTextClass(activeFolderId === ALL_FOLDERS)}>
          <Folder className="w-3.5 h-3.5" />
          {t("adminMisc.knowledge.allDocuments")}
          <span className="text-[10px] font-bold text-[var(--text-secondary)]">
            {totalDocuments}
          </span>
        </span>
      </button>

      {folders.map((folder) => {
        const active = String(activeFolderId) === String(folder.id);
        return (
          <div key={folder.id} className={chipClass(active)}>
            <button
              type="button"
              onClick={() => onSelectFolder(String(folder.id))}
              className={chipTextClass(active)}
            >
              <Folder className="w-3.5 h-3.5" />
              {folder.name}
              <span className="text-[10px] font-bold text-[var(--text-secondary)]">
                {folder.document_count}
              </span>
            </button>
            {active && (
              <div className="flex items-center gap-0.5 pr-1.5">
                <button
                  onClick={() => onRenameFolder(folder)}
                  title={t("adminMisc.knowledge.renameFolder")}
                  aria-label={t("adminMisc.knowledge.renameFolder")}
                  className="p-1 rounded-full hover:bg-primary transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onMergeFolder(folder)}
                  title={t("adminMisc.knowledge.mergeFolder")}
                  aria-label={t("adminMisc.knowledge.mergeFolder")}
                  className="p-1 rounded-full hover:bg-primary transition-colors"
                >
                  <FolderInput className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => onDeleteFolder(folder)}
                  title={t("adminMisc.knowledge.deleteFolder")}
                  aria-label={t("adminMisc.knowledge.deleteFolder")}
                  className="p-1 rounded-full hover:bg-primary text-rose-500 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div className="relative ml-auto w-full sm:w-64">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: "var(--text-tertiary)" }}
        />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t("adminMisc.knowledge.filterLibrary")}
          className="w-full bg-primary border border-[var(--border-primary)] rounded-full py-2 pl-9 pr-3 text-xs font-bold"
        />
      </div>
    </div>
  );
}
