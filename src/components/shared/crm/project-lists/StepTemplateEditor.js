"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import { useI18n } from "@/lib/i18n";
import { STEP_KINDS, emptyStep } from "./projectListOptions";

export default function StepTemplateEditor({ steps, onChange }) {
  const { t } = useI18n();

  const update = (index, patch) => {
    onChange(steps.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  };

  const move = (index, delta) => {
    const target = index + delta;
    if (target < 0 || target >= steps.length) return;
    const next = [...steps];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
        {t("crm.projectLists.form.stepsHint")}
      </p>
      {steps.map((step, index) => (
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
                disabled={index === steps.length - 1}
                onClick={() => move(index, 1)}
              />
              <AppButton
                variant="ghost"
                size="sm"
                icon={Trash2}
                aria-label={t("crm.projectLists.form.removeStep")}
                title={t("crm.projectLists.form.removeStep")}
                onClick={() => onChange(steps.filter((_, i) => i !== index))}
              />
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <AppInput
              label={t("crm.projectLists.form.stepTitle")}
              value={step.title}
              onChange={(event) => update(index, { title: event.target.value })}
            />
            <AppSelect
              label={t("crm.projectLists.form.stepKind")}
              value={step.kind}
              onChange={(event) => update(index, { kind: event.target.value })}
              options={STEP_KINDS.map((kind) => ({
                value: kind,
                label: t(`crm.projectLists.form.kind.${kind}`),
              }))}
            />
          </div>
          <AppInput
            label={t("crm.projectLists.form.stepDescription")}
            value={step.description}
            onChange={(event) => update(index, { description: event.target.value })}
          />
        </div>
      ))}
      <AppButton variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...steps, emptyStep()])}>
        {t("crm.projectLists.form.addStep")}
      </AppButton>
    </div>
  );
}
