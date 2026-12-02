"use client";

import { useState } from "react";
import { FileCheck, Loader2, Paperclip, Upload, X } from "lucide-react";
import AppModal from "@/components/ui/AppModal";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";

/**
 * Edit a document: retitle/redescribe it, move it to another folder, and attach
 * more PDFs. The parent performs the upload and the save.
 */
export default function EditDocumentModal({
  note,
  folderOptions,
  presetFolderId,
  saving,
  onClose,
  onSubmit,
}) {
  const { t } = useI18n();
  const [title, setTitle] = useState(note.title || "");
  const [description, setDescription] = useState(note.description || "");
  const [folderId, setFolderId] = useState(presetFolderId || "");
  const [stagedFiles, setStagedFiles] = useState([]);
  const [error, setError] = useState("");

  const stageFiles = (event) => {
    const pdfs = Array.from(event.target.files).filter(
      (file) => file.type === "application/pdf",
    );
    setStagedFiles((previous) => [...previous, ...pdfs]);
    event.target.value = "";
  };

  const submit = async () => {
    if (!title.trim()) return setError(t("adminMisc.knowledge.missionTitleRequired"));
    if (!folderId) return setError(t("adminMisc.knowledge.folderRequired"));

    setError("");
    const message = await onSubmit({
      title,
      description,
      folderId,
      stagedFiles,
    });
    if (message) setError(message);
  };

  return (
    <AppModal
      isOpen
      onClose={() => !saving && onClose()}
      title={t("adminMisc.knowledge.editIntelligenceNode")}
      size="md"
    >
      <div className="space-y-6">
        <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">
          {t("adminMisc.knowledge.operationalId", { id: note.id })}
        </p>

        <AppInput
          label={t("adminMisc.knowledge.missionTitle")}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />

        <div className="space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-wider ml-1 text-[var(--text-secondary)]">
            {t("adminMisc.knowledge.strategicDescription")}
          </label>
          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            className="w-full bg-primary border border-[var(--border-primary)] rounded-xl p-4 font-bold text-[var(--text-primary)] outline-none focus:border-[var(--brand-orange)] resize-none"
          />
        </div>

        <AppSelect
          label={t("adminMisc.knowledge.folder")}
          value={folderId}
          placeholder={t("adminMisc.knowledge.selectFolder")}
          options={folderOptions}
          onChange={(event) => setFolderId(event.target.value)}
        />

        {note.files?.length > 0 && (
          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 ml-2">
              {t("adminMisc.knowledge.existingResources")}
            </label>
            <div className="space-y-2">
              {note.files.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center justify-between p-3 bg-emerald-500/5 border border-emerald-500/20 rounded-xl"
                >
                  <div className="flex items-center gap-3">
                    <FileCheck className="w-4 h-4 text-emerald-500" />
                    <span className="text-[10px] font-bold text-[var(--text-primary)] uppercase truncate max-w-[250px]">
                      {file.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase text-emerald-500 bg-emerald-500/10 px-2 py-1 rounded">
                    {t("adminMisc.knowledge.active")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--brand-orange)] ml-2">
            {t("adminMisc.knowledge.stageNewResources", { count: stagedFiles.length })}
          </label>
          <div className="grid grid-cols-1 gap-3">
            {stagedFiles.map((file, fileIndex) => (
              <div
                key={`${file.name}-${fileIndex}`}
                className="flex items-center justify-between p-3 bg-brand-orange/5 border border-brand-orange/20 rounded-xl"
              >
                <div className="flex items-center gap-3">
                  <Upload className="w-4 h-4 text-[var(--brand-orange)]" />
                  <span className="text-[10px] font-bold text-[var(--text-primary)] uppercase truncate max-w-[250px]">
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
            <label className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-[var(--border-primary)] rounded-2xl cursor-pointer hover:border-[var(--brand-orange)] transition-all">
              <input
                type="file"
                accept=".pdf"
                multiple
                className="hidden"
                onChange={stageFiles}
                disabled={saving}
              />
              <Paperclip className="w-6 h-6 mb-2 text-[var(--brand-orange)]" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                {t("adminMisc.knowledge.attachPdfResources")}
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
          className="btn btn-primary w-full py-5 text-sm font-bold uppercase tracking-wide shadow-xl shadow-orange-500/20"
        >
          {saving ? (
            <div className="flex items-center justify-center gap-3">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>{t("adminMisc.knowledge.syncing")}</span>
            </div>
          ) : (
            t("adminMisc.knowledge.updateNode")
          )}
        </button>
      </div>
    </AppModal>
  );
}
