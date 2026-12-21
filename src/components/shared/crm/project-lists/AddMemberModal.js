"use client";

import { useState } from "react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppModal from "@/components/ui/AppModal";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";
import { requestJson } from "./projectListApi";

const TEXT_FIELDS = [
  ["name", "crm.projectLists.member.name"],
  ["email", "crm.projectLists.member.email"],
  ["phone", "crm.projectLists.member.phone"],
  ["whatsapp", "crm.projectLists.member.whatsapp"],
  ["organisation", "crm.projectLists.member.organisation"],
  ["jobTitle", "crm.projectLists.member.jobTitle"],
];

export default function AddMemberModal({ listId, fields = [], onClose, onAdded }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    organisation: "",
    jobTitle: "",
    description: "",
    fieldValues: {},
  });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const setField = (key) => (event) => {
    setForm((current) => ({ ...current, [key]: event.target.value }));
  };

  const setCustomField = (fieldId) => (event) => {
    setForm((current) => ({
      ...current,
      fieldValues: { ...current.fieldValues, [fieldId]: event.target.value },
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    const result = await requestJson(`/api/crm/lists/${listId}/members`, {
      method: "POST",
      body: {
        ...form,
        fieldValues: Object.fromEntries(
          Object.entries(form.fieldValues).filter(([, value]) => value !== ""),
        ),
      },
    });
    setSaving(false);
    if (!result.ok) {
      setError(t(result.error));
      return;
    }
    onAdded?.();
    onClose();
  };

  return (
    <AppModal isOpen onClose={onClose} title={t("crm.projectLists.member.title")} size="lg">
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          {TEXT_FIELDS.map(([key, labelKey]) => (
            <AppInput
              key={key}
              label={t(labelKey)}
              type={key === "email" ? "email" : "text"}
              value={form[key]}
              onChange={setField(key)}
            />
          ))}
        </div>
        <AppInput
          label={t("crm.projectLists.member.description")}
          value={form.description}
          onChange={setField("description")}
        />
        {fields.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-black uppercase tracking-tight" style={{ color: "var(--text-primary)" }}>
              {t("crm.projectLists.form.fieldsTitle")}
            </h3>
            <div className="grid gap-4 md:grid-cols-2">
              {fields.map((field) => {
                const value = form.fieldValues[field.id] ?? "";
                if (field.type === "choice") {
                  return (
                    <AppSelect
                      key={field.id}
                      label={field.label}
                      value={value}
                      onChange={setCustomField(field.id)}
                      placeholder={t("crm.projectLists.ui.selectValue")}
                      options={(field.options || []).map((option) => ({ value: option, label: option }))}
                    />
                  );
                }
                if (field.type === "yesno") {
                  return (
                    <AppSelect
                      key={field.id}
                      label={field.label}
                      value={value}
                      onChange={setCustomField(field.id)}
                      placeholder={t("crm.projectLists.ui.selectValue")}
                      options={[
                        { value: "yes", label: t("crm.projectLists.member.yes") },
                        { value: "no", label: t("crm.projectLists.member.no") },
                      ]}
                    />
                  );
                }
                return (
                  <AppInput
                    key={field.id}
                    label={field.label}
                    type={field.type === "date" ? "date" : "text"}
                    value={value}
                    onChange={setCustomField(field.id)}
                  />
                );
              })}
            </div>
          </div>
        )}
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
            {t("crm.projectLists.member.submit")}
          </AppButton>
        </div>
      </form>
    </AppModal>
  );
}
