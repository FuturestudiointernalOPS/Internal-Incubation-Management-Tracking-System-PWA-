"use client";

import { Edit3, Folder, FolderInput, FolderPlus, Search, Trash2 } from "lucide-react";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { useI18n } from "@/lib/i18n";
import { ALL_FOLDERS } from "./lib";

function FolderRow({ active, name, count, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left transition-all ${
        active
          ? "bg-brand-orange/10 text-[var(--brand-orange)]"
          : "hover:bg-primary"
      }`}
    >
      <span className="text-[11px] font-bold uppercase tracking-wide truncate">
        {name}
      </span>
      <span className="text-[10px] font-bold text-[var(--text-secondary)]">
        {count}
      </span>
    </button>
  );
}

/**
 * The folder index: every drawer with its document count, the actions that
 * apply to the selected drawer, and the library search.
 */
export default function FolderPanel({
  folders,
  totalDocuments,
  activeFolderId,
  activeFolder,
  search,
  loading,
  onSelectFolder,
  onNewFolder,
  onRenameFolder,
  onMergeFolder,
  onDeleteFolder,
  onSearchChange,
}) {
  const { t } = useI18n();

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Folder className="w-4 h-4 text-[var(--brand-orange)]" />
          <h3 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
            {t("adminMisc.knowledge.folders")}
          </h3>
        </div>
        <button
          onClick={onNewFolder}
          title={t("adminMisc.knowledge.newFolder")}
          aria-label={t("adminMisc.knowledge.newFolder")}
          className="p-1.5 rounded-lg hover:bg-primary transition-colors"
        >
          <FolderPlus className="w-4 h-4" />
        </button>
      </div>

      <div className="space-y-1">
        <FolderRow
          active={activeFolderId === ALL_FOLDERS}
          name={t("adminMisc.knowledge.allDocuments")}
          count={totalDocuments}
          onClick={() => onSelectFolder(ALL_FOLDERS)}
        />
        {folders.map((folder) => (
          <FolderRow
            key={folder.id}
            active={String(activeFolderId) === String(folder.id)}
            name={folder.name}
            count={folder.document_count}
            onClick={() => onSelectFolder(String(folder.id))}
          />
        ))}
      </div>

      {activeFolder && (
        <div className="border-t border-[var(--border-primary)] pt-3 flex items-center gap-1">
          <button
            onClick={() => onRenameFolder(activeFolder)}
            title={t("adminMisc.knowledge.renameFolder")}
            aria-label={t("adminMisc.knowledge.renameFolder")}
            className="p-2 rounded-lg hover:bg-primary transition-colors"
          >
            <Edit3 className="w-4 h-4" />
          </button>
          <button
            onClick={() => onMergeFolder(activeFolder)}
            title={t("adminMisc.knowledge.mergeFolder")}
            aria-label={t("adminMisc.knowledge.mergeFolder")}
            className="p-2 rounded-lg hover:bg-primary transition-colors"
          >
            <FolderInput className="w-4 h-4" />
          </button>
          <button
            onClick={() => onDeleteFolder(activeFolder)}
            title={t("adminMisc.knowledge.deleteFolder")}
            aria-label={t("adminMisc.knowledge.deleteFolder")}
            className="p-2 rounded-lg hover:bg-primary text-rose-500 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="relative">
        <Search
          className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4"
          style={{ color: "var(--text-tertiary)" }}
        />
        <input
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder={t("adminMisc.knowledge.filterLibrary")}
          className="w-full bg-primary border border-[var(--border-primary)] rounded-xl py-3 pl-10 text-sm font-bold"
        />
      </div>

      {loading && <TableSkeleton rows={4} />}
    </div>
  );
}
