"use client";

import { useState } from "react";
import { FileCheck, Files, Loader2, X } from "lucide-react";
import AppModal from "@/components/ui/AppModal";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";
import { NEW_FOLDER_OPTION } from "./lib";

/**
 * Create a document: title, description, folder (existing or created in the
 * same step) and the PDFs to attach. The parent performs the upload and the
 * save; `onSubmit` returns a translated error message when it was refused.
 */
export default function CreateDocumentModal({
  folderOptions,
  presetFolderId,
  saving,
  onClose,
  onSubmit,
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [folderId, setFolderId] = useState(presetFolderId || "");
  const [newFolderName, setNewFolderName] = useState("");
  const [stagedFiles, setStagedFiles] = useState([]);
  const [error, setError] = useState("");

  const stageFiles = (event) => {
    const pdfs = Array.from(event.target.files).filter(
      (file) => file.type === "application/pdf",
    );
    if (pdfs.length === 0) {
      setError(t("adminMisc.knowledge.pdfsOnly"));
      return;
    }
    setError("");
    setStagedFiles((previous) => [...previous, ...pdfs]);
    event.target.value = "";
  };

  const submit = async () => {
    if (!title.trim()) return setError(t("adminMisc.knowledge.missionTitleRequired"));
    if (stagedFiles.length === 0) return setError(t("adminMisc.knowledge.pdfRequired"));
    if (!folderId) return setError(t("adminMisc.knowledge.folderRequired"));
    if (folderId === NEW_FOLDER_OPTION && !newFolderName.trim()) {
      return setError(t("adminMisc.knowledge.folderNameRequired"));
    }

    setError("");
    const message = await onSubmit({
      title,
      description,
      stagedFiles,
      folderId,
      newFolderName,
    });
    if (message) setError(message);
  };

  return (
    <AppModal
      isOpen
      onClose={() => !saving && onClose()}
      title={t("adminMisc.knowledge.newKnowledgeNode")}
      size="md"
    >
      <div className="space-y-6">
        <AppInput
          label={t("adminMisc.knowledge.nodeTitle")}
          value={title}
          placeholder={t("adminMisc.knowledge.nodeTitle")}
          onChange={(event) => setTitle(event.target.value)}
        />

        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-wider ml-1 text-[var(--text-secondary)]">
            {t("adminMisc.knowledge.strategicDescription")}
          </label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={t("adminMisc.knowledge.strategicDescriptionPlaceholder")}
            rows={3}
            className="w-full bg-primary border border-[var(--border-primary)] rounded-xl p-4 font-bold text-[var(--text-primary)] outline-none focus:border-[var(--brand-orange)] resize-none"
          />
        </div>

        <div className="space-y-3">
          <AppSelect
            label={t("adminMisc.knowledge.folder")}
            value={folderId}
            placeholder={t("adminMisc.knowledge.selectFolder")}
            options={[
              ...folderOptions,
              {
                value: NEW_FOLDER_OPTION,
                label: t("adminMisc.knowledge.createNewFolderOption"),
              },
            ]}
            onChange={(event) => setFolderId(event.target.value)}
          />
          {folderId === NEW_FOLDER_OPTION && (
            <AppInput
              label={t("adminMisc.knowledge.folderName")}
              value={newFolderName}
              placeholder={t("adminMisc.knowledge.folderNamePlaceholder")}
              onChange={(event) => setNewFolderName(event.target.value)}
            />
          )}
        </div>

        <div className="space-y-4">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] ml-2">
            {t("adminMisc.knowledge.assetStagingArea", { count: stagedFiles.length })}
          </label>
          <div className="grid grid-cols-1 gap-3">
            {stagedFiles.map((file, fileIndex) => (
              <div
                key={`${file.name}-${fileIndex}`}
                className="flex items-center justify-between p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl"
              >
                <div className="flex items-center gap-3">
                  <FileCheck className="w-4 h-4 text-emerald-500" />
                  <span className="text-[10px] font-bold text-[var(--text-primary)] uppercase truncate max-w-[200px]">
                    {file.name}
                  </span>
                </div>
                <button
                  onClick={() =>
                    setStagedFiles((previous) =>
                      previous.filter((_, index) => index !== fileIndex),
                    )
                  }
                  className="text-rose-500 hover:opacity-70 transition-opacity"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <label className="flex flex-col items-center justify-center py-10 border-2 border-dashed border-[var(--border-primary)] rounded-2xl cursor-pointer hover:border-[var(--brand-orange)] transition-all">
              <input
                type="file"
                accept=".pdf"
                multiple
                className="hidden"
                onChange={stageFiles}
                disabled={saving}
              />
              <Files className="w-6 h-6 mb-2 text-[var(--brand-orange)]" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                {t("adminMisc.knowledge.stagePdfs")}
              </span>
            </label>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-[11px] font-bold text-rose-500">
            {error}
          </p>
        )}

        <button
          onClick={submit}
          disabled={saving || !title}
          className="btn btn-primary w-full py-5 text-sm font-bold uppercase tracking-wide"
        >
          {saving ? (
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{t("adminMisc.knowledge.deploying")}</span>
            </div>
          ) : (
            t("adminMisc.knowledge.deployNode")
          )}
        </button>
      </div>
    </AppModal>
  );
}
