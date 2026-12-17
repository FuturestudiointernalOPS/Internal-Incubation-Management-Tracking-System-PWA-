"use client";

import { Paperclip } from "lucide-react";
import AppModal from "@/components/ui/AppModal";

/**
 * The inline "add a resource" editor for one task.
 *
 * `TaskRow` decides when it is mounted (`addResourceTaskId === task.id`); this
 * renders the form itself.
 */
export default function TaskRowResourceForm({
  task,
  resourceForm,
  setResourceForm,
  resourceFile,
  setResourceFile,
  resourceAdding,
  handleSaveResource,
  setAddResourceTaskId,
  t,
}) {
  return (
    <AppModal
      isOpen
      onClose={() => setAddResourceTaskId(null)}
      title={`${t("staff.weekly.card.resource")} · ${task.title}`}
      size="md"
    >
    <div className="tk-panel">
      <div className="tk-fields">
        <input
          type="text"
          placeholder={t("staff.weekly.card.resourceName")}
          aria-label={t("staff.weekly.card.resourceName")}
          value={resourceForm.name}
          onChange={(event) =>
            setResourceForm((previousForm) => ({ ...previousForm, name: event.target.value }))
          }
          className="tk-input"
        />
        <input
          type="url"
          placeholder={t("staff.weekly.card.resourceUrl")}
          aria-label={t("staff.weekly.card.resourceUrl")}
          value={resourceForm.url}
          onChange={(event) =>
            setResourceForm((previousForm) => ({ ...previousForm, url: event.target.value }))
          }
          className="tk-input"
          autoFocus
        />
      </div>
      <div className="tk-panel-foot">
        <label className="tk-file">
          <input
            type="file"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            onChange={(event) => setResourceFile(event.target.files?.[0] || null)}
          />
          <span className="stf-btn sm">
            <Paperclip aria-hidden="true" />
            {t("staff.weekly.card.chooseFile")}
          </span>
          <span className="tk-file-name">
            {resourceFile ? resourceFile.name : t("staff.weekly.card.noFileChosen")}
          </span>
        </label>
        <div className="tk-panel-btns">
          <button
            type="button"
            className="stf-btn sm"
            onClick={() => setAddResourceTaskId(null)}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="stf-btn sm pr"
            onClick={() => handleSaveResource(task.id)}
            disabled={(!resourceFile && !resourceForm.url) || resourceAdding}
          >
            {resourceAdding ? t("common.saving") : t("staff.weekly.card.saveResource")}
          </button>
        </div>
      </div>
    </div>
    </AppModal>
  );
}
