"use client";

import { Archive, FolderInput, Library, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/** Page title and the three library-level actions. */
export default function KnowledgeHeader({
  activeTab,
  onNewFolder,
  onToggleArchive,
  onCreate,
}) {
  const { t } = useI18n();

  return (
    <header className="flex flex-col lg:flex-row justify-between items-start lg:items-end gap-6 border-b border-[var(--border-primary)] pb-10">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Library className="w-4 h-4 text-[var(--brand-orange)]" />
          <span className="text-[10px] font-bold text-[var(--brand-orange)] uppercase tracking-widest">
            {t("adminMisc.knowledge.operationalIntelligence")}
          </span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[var(--text-primary)] uppercase">
          {t("adminMisc.knowledge.title")}
        </h1>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={onNewFolder} className="btn btn-secondary gap-2">
          <FolderInput className="w-4 h-4" />
          {t("adminMisc.knowledge.newFolder")}
        </button>
        <button
          onClick={onToggleArchive}
          className={`btn btn-secondary gap-2 ${
            activeTab === "archive"
              ? "border-[var(--brand-orange)] text-[var(--brand-orange)]"
              : ""
          }`}
        >
          <Archive className="w-4 h-4" />
          {activeTab === "archive"
            ? t("adminMisc.knowledge.activeRecords")
            : t("adminMisc.knowledge.archive")}
        </button>
        <button onClick={onCreate} className="btn btn-primary gap-2">
          <Plus className="w-4 h-4" />
          {t("adminMisc.knowledge.createNode")}
        </button>
      </div>
    </header>
  );
}
