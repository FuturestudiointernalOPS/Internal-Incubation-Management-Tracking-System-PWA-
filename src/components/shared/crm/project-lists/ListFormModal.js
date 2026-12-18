"use client";

import { useState } from "react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppModal from "@/components/ui/AppModal";
import { useI18n } from "@/lib/i18n";
import FieldsEditor from "./FieldsEditor";
import StepTemplateEditor from "./StepTemplateEditor";
import { defaultSteps } from "./projectListOptions";
import { requestJson } from "./projectListApi";

export default function ListFormModal({ projectId, onClose, onCreated }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [steps, setSteps] = useState(() => defaultSteps(t));
  const [fields, setFields] = useState([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const result = await requestJson(`/api/crm/projects/${projectId}/lists`, {
      method: "POST",
      body: {
        name,
        description,
        steps: steps.map((step) => ({
          title: step.title.trim(),
          description: step.description.trim(),
          kind: step.kind,
        })),
        fields: fields.map((field) => ({
          label: field.label.trim(),
          type: field.type,
          options: field.type === "choice" ? field.options : [],
        })),
      },
    });
    setSaving(false);
    if (!result.ok) {
      setError(t(result.error));
      return;
    }
    onCreated?.(result.data?.list);
    onClose();
  };

  return (
    <AppModal
      isOpen
      onClose={onClose}
      title={t("crm.projectLists.form.newListTitle")}
      size="xl"
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <AppInput
            label={t("crm.projectLists.form.name")}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
          <AppInput
            label={t("crm.projectLists.form.description")}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
            {t("crm.projectLists.form.stepsTitle")}
          </h3>
          <div className="mt-3">
            <StepTemplateEditor steps={steps} onChange={setSteps} />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
            {t("crm.projectLists.form.fieldsTitle")}
          </h3>
          <div className="mt-3">
            <FieldsEditor fields={fields} onChange={setFields} />
          </div>
        </div>
        {error && (
          <p role="alert" className="text-[11px] font-bold text-rose-500">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <AppButton variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </AppButton>
          <AppButton type="submit" variant="primary" loading={saving}>
            {t("crm.projectLists.form.create")}
          </AppButton>
        </div>
      </form>
    </AppModal>
  );
}
