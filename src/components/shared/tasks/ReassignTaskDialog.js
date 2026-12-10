"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import StaffPicker from "@/components/shared/people/StaffPicker";

/**
 * ReassignTaskDialog — opened from a "task declined" notification: shows who
 * declined and why, and lets the assigner give the task to someone else.
 *
 * Sends POST /api/tasks/assignments { action: "reassign", assignment_id,
 * new_assignee_id }: the new person receives a pending assignment to accept.
 *
 * Props:
 *   params   — the notice's params: { assignment_id, task, actor, reason }
 *   onClose()
 *   onDone({ name })
 */
export default function ReassignTaskDialog({ params, onClose, onDone }) {
  const { t } = useI18n();
  const [person, setPerson] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async () => {
    if (!person || saving) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/tasks/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assignment_id: params.assignment_id,
          action: "reassign",
          new_assignee_id: person.cid,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        const key = typeof data.error === "string" && data.error.startsWith("errors.") ? data.error : null;
        setError(key ? t(key) : t("common.reassignTask.failed"));
        return;
      }
      onDone({ name: person.name || person.email || person.cid });
    } catch {
      setError(t("errors.networkError"));
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reassign-task-title"
        className="card w-full max-w-md flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 border-b border-[var(--border-primary)]">
          <h2 id="reassign-task-title" className="text-sm font-black text-[var(--text-primary)] uppercase tracking-tight">
            {t("common.reassignTask.title")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="p-1 rounded-lg hover:bg-tertiary transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-3 px-5 py-4">
          <p className="text-xs text-[var(--text-primary)]">
            {t("common.reassignTask.hint", { task: params.task || "" })}
          </p>
          {params.reason && (
            <p className="text-[11px] rounded-lg bg-rose-500/10 text-rose-500 px-3 py-2">
              {t("common.reassignTask.declinedBy", { actor: params.actor || "", reason: params.reason })}
            </p>
          )}
          <StaffPicker
            value={person}
            onChange={setPerson}
            placeholder={t("common.staffPicker.assigneePlaceholder")}
          />
          {error && (
            <p role="alert" className="text-[10px] font-bold text-rose-500">{error}</p>
          )}
        </div>

        <div className="flex gap-3 px-5 pb-5 pt-3 border-t border-[var(--border-primary)]">
          <button type="button" onClick={onClose} className="flex-1 btn btn-secondary py-3 text-[10px] font-black uppercase tracking-widest">
            {t("adminMisc.projectsList.cancel")}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!person || saving}
            className="flex-1 btn btn-primary py-3 text-[10px] font-black uppercase tracking-widest disabled:opacity-40"
          >
            {saving ? "…" : t("common.reassignTask.submit")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
