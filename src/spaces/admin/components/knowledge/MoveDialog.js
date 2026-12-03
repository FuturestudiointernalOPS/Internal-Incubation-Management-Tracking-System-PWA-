"use client";

import { useState } from "react";
import AppModal from "@/components/ui/AppModal";
import AppSelect from "@/components/ui/AppSelect";
import AppButton from "@/components/ui/AppButton";
import { useI18n } from "@/lib/i18n";

/**
 * Two jobs, one surface:
 *   - move the selected documents into a folder;
 *   - merge a folder: move ALL its documents into another folder, then delete
 *     the emptied source folder.
 *
 * `onSubmit(targetFolderId)` returns a translated error message, or null when
 * the server accepted the change.
 */
export default function MoveDialog({ dialog, candidates, onClose, onSubmit }) {
  const { t } = useI18n();
  const [targetId, setTargetId] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  if (!dialog) return null;

  const isMerge = Boolean(dialog.merge);
  const documentCount = isMerge
    ? dialog.merge.total_document_count ?? dialog.merge.document_count ?? 0
    : dialog.ids?.length || 0;

  const submit = async () => {
    if (!targetId) {
      setError(t("adminMisc.knowledge.selectFolder"));
      return;
    }
    setWorking(true);
    setError("");
    try {
      const message = await onSubmit(targetId);
      if (message) setError(message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title={
        isMerge
          ? t("adminMisc.knowledge.mergeFolderTitle")
          : t("adminMisc.knowledge.moveDocuments")
      }
      size="sm"
    >
      <div className="space-y-5">
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {isMerge
            ? t("adminMisc.knowledge.mergeHint", {
                count: documentCount,
                name: dialog.merge.name,
              })
            : t("adminMisc.knowledge.moveHint", { count: documentCount })}
        </p>

        <AppSelect
          label={t("adminMisc.knowledge.targetFolder")}
          value={targetId}
          placeholder={t("adminMisc.knowledge.selectFolder")}
          options={candidates}
          error={error}
          onChange={(event) => {
            setTargetId(event.target.value);
            if (error) setError("");
          }}
        />

        <div className="flex justify-end gap-2">
          <AppButton variant="secondary" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </AppButton>
          <AppButton
            size="sm"
            variant={isMerge ? "danger" : "primary"}
            loading={working}
            disabled={!targetId}
            onClick={submit}
          >
            {isMerge
              ? t("adminMisc.knowledge.mergeAndDelete")
              : t("adminMisc.knowledge.move")}
          </AppButton>
        </div>
      </div>
    </AppModal>
  );
}
