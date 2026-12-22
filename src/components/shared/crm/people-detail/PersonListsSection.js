"use client";

import Link from "next/link";
import { ExternalLink, ListChecks } from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import AppEmptyState from "@/components/ui/AppEmptyState";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import { isOverdue } from "@/components/shared/crm/nextActionState";

/**
 * Meeting point 1 — the person pop-up's "Lists" section.
 * OWNER: Intern 2. PLACED BY: Intern 1.
 */
export default function PersonListsSection({ cid }) {
  const { t } = useI18n();
  const { data: lists, loading } = useApi(
    cid ? `/api/crm/person-lists/${encodeURIComponent(cid)}` : null,
    { defaultValue: [], transform: (d) => d?.lists || [], deps: [cid] }
  );

  return (
    <section>
      <SectionHead icon={ListChecks} title={t("crm.prospecting.listsSection.title")} />
      {loading ? (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{t("common.loading")}</p>
      ) : !lists || lists.length === 0 ? (
        <AppEmptyState
          size="sm"
          icon={ListChecks}
          title={t("crm.prospecting.listsSection.empty")}
          description={t("crm.prospecting.listsSection.emptyHint")}
        />
      ) : (
        <div className="space-y-4">
          {lists.map((entry) => (
            <div key={entry.listId} className="rounded-[var(--radius-md)] border p-4 space-y-3" style={{ borderColor: "var(--border-primary)", background: "var(--surface-1)" }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                    {entry.projectName || t("crm.projectLists.ui.unknownProject")} · {entry.listName}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: "var(--text-secondary)" }}>
                    {entry.currentStep ? (
                      <>
                        <span>{t("crm.projectLists.steps.currentStep")}: {entry.currentStep.position} · {entry.currentStep.title}</span>
                        <AppStatusBadge status={entry.currentStep.status} label={t(`crm.projectLists.steps.status.${entry.currentStep.status}`)} />
                      </>
                    ) : (
                      <span>{t("crm.projectLists.steps.noCurrentStep")}</span>
                    )}
                    {entry.nextActionAt && (
                      <span style={{ color: isOverdue(entry.nextActionAt) ? "var(--danger)" : "var(--text-secondary)", fontWeight: isOverdue(entry.nextActionAt) ? 700 : 400 }}>
                        {t("crm.projectLists.steps.nextAction")}: {String(entry.nextActionAt).slice(0, 10)}
                      </span>
                    )}
                  </div>
                  {entry.lastResponse && (
                    <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                      <span className="font-semibold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.lastResponse")}:</span> {entry.lastResponse}
                    </p>
                  )}
                </div>
                <Link href={`/staff/projects/${entry.projectId}?tab=contacts&list=${entry.listId}`} className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--brand-orange)" }}>
                  {t("crm.projectLists.steps.openList")} <ExternalLink className="h-3 w-3" />
                </Link>
              </div>

              {(entry.steps || []).length > 0 && (
                <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border-primary)" }}>
                  {entry.steps.map((step) => (
                    <div key={step.id} className="text-sm" style={{ color: "var(--text-secondary)" }}>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold" style={{ color: "var(--text-primary)" }}>{step.position}. {step.title}</span>
                        <AppStatusBadge status={step.status} label={t(`crm.projectLists.steps.status.${step.status}`)} />
                      </div>
                      {step.response && <p className="mt-1"><span className="font-semibold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.response")}:</span> {step.response}</p>}
                      {step.meeting_note && <p className="mt-1"><span className="font-semibold" style={{ color: "var(--text-primary)" }}>{t("crm.projectLists.steps.meetingNote")}:</span> {step.meeting_note}</p>}
                    </div>
                  ))}
                </div>
              )}

              {(entry.notes || []).length > 0 && (
                <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border-primary)" }}>
                  <p className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>{t("crm.projectLists.steps.notesTitle")}</p>
                  {entry.notes.map((note) => (
                    <div key={note.id} className="text-sm" style={{ color: "var(--text-secondary)" }}>
                      <p>{note.body}</p>
                      {Array.isArray(note.links) && note.links.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-2">
                          {note.links.map((l, i) => (l?.url ? <a key={i} href={l.url} target="_blank" rel="noreferrer" className="underline" style={{ color: "var(--brand-orange)" }}>{l.name || l.url}</a> : null))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
