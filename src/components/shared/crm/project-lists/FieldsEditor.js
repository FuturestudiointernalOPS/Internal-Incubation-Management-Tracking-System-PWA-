"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";
import { FIELD_TYPES, emptyField } from "./projectListOptions";

export default function FieldsEditor({ fields, onChange }) {
  const { t } = useI18n();

  const update = (index, patch) => {
    onChange(fields.map((field, i) => (i === index ? { ...field, ...patch } : field)));
  };

  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
        {t("crm.projectLists.form.fieldsHint")}
      </p>
      {fields.map((field, index) => (
        <div
          key={index}
          className="rounded-[var(--radius-md)] p-4 space-y-3"
          style={{ border: "1px solid var(--border-primary)", background: "var(--surface-2)" }}
        >
          <div className="flex items-center justify-between gap-3">
            <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
              {index + 1}
            </span>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <AppButton
                variant="ghost"
                size="sm"
                icon={ArrowUp}
                aria-label={t("crm.projectLists.form.moveUp")}
                title={t("crm.projectLists.form.moveUp")}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              />
              <AppButton
                variant="ghost"
                size="sm"
                icon={ArrowDown}
                aria-label={t("crm.projectLists.form.moveDown")}
                title={t("crm.projectLists.form.moveDown")}
                disabled={index === fields.length - 1}
                onClick={() => move(index, 1)}
              />
              <AppButton
                variant="ghost"
                size="sm"
                icon={Trash2}
                aria-label={t("crm.projectLists.form.removeField")}
                title={t("crm.projectLists.form.removeField")}
                onClick={() => onChange(fields.filter((_, i) => i !== index))}
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <AppInput
              label={t("crm.projectLists.form.fieldLabel")}
              value={field.label}
              onChange={(event) => update(index, { label: event.target.value })}
            />
            <AppSelect
              label={t("crm.projectLists.form.fieldType")}
              value={field.type}
              onChange={(event) => update(index, { type: event.target.value, options: [] })}
              options={FIELD_TYPES.map((type) => ({
                value: type,
                label: t(`crm.projectLists.form.type.${type}`),
              }))}
            />
          </div>
          {field.type === "choice" && (
            <AppInput
              label={t("crm.projectLists.form.fieldOptions")}
              value={(field.options || []).join(", ")}
              onChange={(event) =>
                update(index, {
                  options: event.target.value.split(",").map((option) => option.trim()).filter(Boolean),
                })
              }
            />
          )}
        </div>
      ))}
      <AppButton variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...fields, emptyField()])}>
        {t("crm.projectLists.form.addField")}
      </AppButton>
    </div>
  );
}
