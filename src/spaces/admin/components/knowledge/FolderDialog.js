"use client";

import { useState } from "react";
import AppModal from "@/components/ui/AppModal";
import AppInput from "@/components/ui/AppInput";
import AppButton from "@/components/ui/AppButton";
import { useI18n } from "@/lib/i18n";

/**
 * Create or rename a folder. Owns its field state; `onSubmit` returns a
 * translated error message, or null when the server accepted the change.
 */
export default function FolderDialog({ dialog, onClose, onSubmit }) {
  const { t } = useI18n();
  const [name, setName] = useState(dialog.folder?.name || "");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  if (!dialog) return null;

  const isRename = dialog.mode === "rename";

  const submit = async () => {
    if (!name.trim()) {
      setError(t("adminMisc.knowledge.folderNameRequired"));
      return;
    }
    setWorking(true);
    setError("");
    try {
      const message = await onSubmit(name);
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
        isRename
          ? t("adminMisc.knowledge.renameFolderTitle")
          : t("adminMisc.knowledge.createFolderTitle")
      }
      size="sm"
    >
      <div className="space-y-5">
        <AppInput
          label={t("adminMisc.knowledge.folderName")}
          value={name}
          placeholder={t("adminMisc.knowledge.folderNamePlaceholder")}
          error={error}
          autoFocus
          onChange={(event) => {
            setName(event.target.value);
            if (error) setError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className="flex justify-end gap-2">
          <AppButton variant="secondary" size="sm" onClick={onClose}>
            {t("common.cancel")}
          </AppButton>
          <AppButton size="sm" loading={working} onClick={submit}>
            {isRename
              ? t("adminMisc.knowledge.saveRename")
              : t("adminMisc.knowledge.createFolder")}
          </AppButton>
        </div>
      </div>
    </AppModal>
  );
}
