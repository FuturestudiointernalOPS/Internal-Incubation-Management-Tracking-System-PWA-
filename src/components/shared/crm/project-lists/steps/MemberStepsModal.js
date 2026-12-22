"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Loader2, Plus } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppModal from "@/components/ui/AppModal";
import AppSelect from "@/components/ui/AppSelect";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import AppTextarea from "@/components/ui/AppTextarea";
import { useI18n } from "@/lib/i18n";
import { isOverdue } from "@/components/shared/crm/nextActionState";
import ScopedNotes from "@/components/shared/ventures/console/ScopedNotes";
import { requestJson } from "../projectListApi";

const STATUS_OPTIONS = ["todo", "done", "no_answer", "declined"];
const KIND_OPTIONS = ["contact", "meeting", "follow_up", "other"];

function normalizeStep(step) {
  return {
    ...step,
    status: step.status || "todo",
    response: step.response || "",
    due_at: step.due_at ? String(step.due_at).slice(0, 10) : "",
    meeting_at: step.meeting_at ? String(step.meeting_at).slice(0, 16) : "",
    attendeesText: Array.isArray(step.attendees) ? step.attendees.join(", ") : "",
    meeting_note: step.meeting_note || "",
  };
}

export default function MemberStepsModal({ listId, member, canEdit = false, onClose, onChanged }) {
  const { t } = useI18n();
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [adding, setAdding] = useState(false);
  const [newStep, setNewStep] = useState({ title: "", kind: "contact", description: "" });

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      setError(null);
      const res = await requestJson(`/api/crm/lists/${listId}/members/${member.id}/steps`);
      if (!alive) return;
      if (!res.ok) {
        setError(res.error || "crm.projectLists.steps.errors.loadFailed");
        setSteps([]);
      } else {
        setSteps((res.data?.steps || []).map(normalizeStep));
      }
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [listId, member.id]);

  const reload = async () => {
    const res = await requestJson(`/api/crm/lists/${listId}/members/${member.id}/steps`);
    if (res.ok) setSteps((res.data?.steps || []).map(normalizeStep));
  };

  const saveStep = async (step, patch) => {
    setError(null);
    const payload = { ...patch };
    if (payload.attendeesText !== undefined) {
      payload.attendees = payload.attendeesText.split(",").map((s) => s.trim()).filter(Boolean);
      delete payload.attendeesText;
    }
    const res = await requestJson(`/api/crm/lists/${listId}/members/${member.id}/steps/${step.id}`, { method: "PATCH", body: payload });
    if (!res.ok) setError(res.error || "crm.projectLists.steps.errors.saveFailed");
    else await reload();
    onChanged?.();
  };

  const move = async (stepId, direction) => {
    setError(null);
    const res = await requestJson(`/api/crm/lists/${listId}/members/${member.id}/steps/reorder`, { method: "POST", body: { stepId, direction } });
    if (!res.ok) setError(res.error || "crm.projectLists.steps.errors.saveFailed");
    else await reload();
  };

  const add = async (e) => {
    e.preventDefault();
    if (!newStep.title.trim()) return;
    setAdding(true);
    setError(null);
    const res = await requestJson(`/api/crm/lists/${listId}/members/${member.id}/steps`, { method: "POST", body: newStep });
    if (!res.ok) setError(res.error || "crm.projectLists.steps.errors.saveFailed");
    else { setNewStep({ title: "", kind: "contact", description: "" }); await reload(); onChanged?.(); }
    setAdding(false);
  };

  const statusOptions = STATUS_OPTIONS.map((s) => ({ value: s, label: t(`crm.projectLists.steps.status.${s}`) }));
  const kindOptions = KIND_OPTIONS.map((k) => ({ value: k, label: t(`crm.projectLists.form.kind.${k}`) }));

  return (
    <AppModal isOpen onClose={onClose} title={t("crm.projectLists.steps.title", { name: member.contact_name || "" })} size="xl">
      <div className="space-y-5">
        {error && <p className="text-sm" style={{ color: "var(--danger)" }}>{t(error)}</p>}
        {loading ? (
          <div className="flex items-center gap-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            <Loader2 className="h-4 w-4 animate-spin" /> {t("crm.projectLists.ui.loading")}
          </div>
        ) : steps.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.steps.empty")}</p>
        ) : (
          <div className="stf-timeline">
            {steps.map((step, idx) => {
              const overdue = step.status === "todo" && isOverdue(step.due_at);
              const meetingBlocked = step.kind === "meeting" && !String(step.meeting_note || "").trim();
              return (
                <div key={step.id} className="stf-tlrow">
                  <div className="stf-tlrail">
                    <div className="stf-tlnum">{step.position ?? idx + 1}</div>
                    {idx < steps.length - 1 && <div className="stf-tlline" />}
                  </div>
                  <div className="stf-tlcard">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="font-bold" style={{ color: "var(--text-primary)" }}>{step.title}</p>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="stf-tag">{t(`crm.projectLists.form.kind.${step.kind}`)}</span>
                          <AppStatusBadge status={step.status} label={t(`crm.projectLists.steps.status.${step.status}`)} />
                          {step.due_at && (
                            <span className="text-[11px] font-semibold" style={{ color: overdue ? "var(--danger)" : "var(--text-secondary)" }}>
                              {t("crm.projectLists.steps.due")}: {step.due_at}{overdue ? ` · ${t("crm.projectLists.steps.overdue")}` : ""}
                            </span>
                          )}
                          {step.done_at && (
                            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
                              {t("crm.projectLists.steps.doneAt")}: {String(step.done_at).slice(0, 10)}
                              {step.done_by_name ? ` · ${step.done_by_name}` : ""}
                            </span>
                          )}
                        </div>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <AppButton variant="ghost" size="sm" icon={ArrowUp} aria-label={t("crm.projectLists.steps.moveUp")} onClick={() => move(step.id, "up")} disabled={idx === 0} />
                          <AppButton variant="ghost" size="sm" icon={ArrowDown} aria-label={t("crm.projectLists.steps.moveDown")} onClick={() => move(step.id, "down")} disabled={idx === steps.length - 1} />
                        </div>
                      )}
                    </div>

                    {canEdit ? (
                      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.steps.statusLabel")}</span>
                          <AppSelect
                            value={step.status}
                            onChange={(e) => {
                              const next = e.target.value;
                              if (step.kind === "meeting" && next === "done" && !String(step.meeting_note || "").trim()) {
                                setError("crm.projectLists.steps.errors.meetingNoteRequired");
                                return;
                              }
                              setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, status: next } : s));
                              saveStep(step, { status: next, meeting_note: step.meeting_note });
                            }}
                            options={statusOptions}
                          />
                          {meetingBlocked && step.status !== "done" && (
                            <p className="mt-1 text-[11px]" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.steps.meetingNoteHint")}</p>
                          )}
                        </label>
                        <AppInput label={t("crm.projectLists.steps.dueAt")} type="date" value={step.due_at || ""} onChange={(e) => setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, due_at: e.target.value } : s))} onBlur={(e) => saveStep(step, { dueAt: e.target.value || null })} />
                        <div className="md:col-span-2">
                          <AppTextarea label={t("crm.projectLists.steps.response")} rows={2} value={step.response || ""} onChange={(e) => setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, response: e.target.value } : s))} onBlur={(e) => saveStep(step, { response: e.target.value })} />
                        </div>
                        {step.kind === "meeting" && (
                          <>
                            <AppInput label={t("crm.projectLists.steps.meetingAt")} type="datetime-local" value={step.meeting_at || ""} onChange={(e) => setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, meeting_at: e.target.value } : s))} onBlur={(e) => saveStep(step, { meetingAt: e.target.value || null })} />
                            <AppInput label={t("crm.projectLists.steps.attendees")} value={step.attendeesText || ""} onChange={(e) => setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, attendeesText: e.target.value } : s))} onBlur={(e) => saveStep(step, { attendeesText: e.target.value })} placeholder={t("crm.projectLists.steps.attendeesPlaceholder")} />
                            <div className="md:col-span-2">
                              <AppTextarea label={t("crm.projectLists.steps.meetingNote")} rows={3} value={step.meeting_note || ""} onChange={(e) => setSteps((prev) => prev.map((s) => s.id === step.id ? { ...s, meeting_note: e.target.value } : s))} onBlur={(e) => saveStep(step, { meetingNote: e.target.value })} placeholder={t("crm.projectLists.steps.meetingNotePlaceholder")} />
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                        {step.response && <p><span className="font-semibold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.response")}:</span> {step.response}</p>}
                        {step.meeting_note && <p><span className="font-semibold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.meetingNote")}:</span> {step.meeting_note}</p>}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="border-t pt-4" style={{ borderColor: "var(--border-primary)" }}>
          <h4 className="mb-3 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.notesTitle")}</h4>
          <ScopedNotes apiBase={`/api/crm/lists/${listId}/members/${member.id}/notes`} scopeType="list_member" scopeId={member.id} />
        </div>

        {canEdit && (
          <form onSubmit={add} className="border-t pt-4 space-y-3" style={{ borderColor: "var(--border-primary)" }}>
            <h4 className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.addStep")}</h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <AppInput label={t("crm.projectLists.steps.stepTitle")} value={newStep.title} onChange={(e) => setNewStep((s) => ({ ...s, title: e.target.value }))} />
              <label className="block">
                <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.form.kind.label")}</span>
                <AppSelect value={newStep.kind} onChange={(e) => setNewStep((s) => ({ ...s, kind: e.target.value }))} options={kindOptions} />
              </label>
              <AppInput label={t("crm.projectLists.steps.description")} value={newStep.description} onChange={(e) => setNewStep((s) => ({ ...s, description: e.target.value }))} />
            </div>
            <div className="flex justify-end">
              <AppButton type="submit" size="sm" icon={Plus} loading={adding}>{t("crm.projectLists.steps.addStep")}</AppButton>
            </div>
          </form>
        )}
      </div>
    </AppModal>
  );
}
