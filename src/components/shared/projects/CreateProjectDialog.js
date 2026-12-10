"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import StaffPicker from "@/components/shared/people/StaffPicker";
import ProjectNameField from "./ProjectNameField";

/**
 * CreateProjectDialog — the new-project form, shared by the staff ("My
 * projects") and the Super Admin ("All projects").
 *
 * - The name field lists every ImpactOS project, favourites first. Picking an
 *   existing one JOINS it (POST /api/projects/join) instead of creating a
 *   duplicate.
 * - A new name creates the project (POST /api/projects): the creator is added
 *   by the server, the leads and collaborators are searched by name or email.
 *
 * Props:
 *   onClose()                                   — dismiss without changes
 *   onDone({ mode: "created" | "joined", projectId, name })
 */

const INPUT =
  "w-full bg-primary border border-[var(--border-primary)] rounded-lg px-3 py-2.5 text-xs font-bold outline-none focus:border-[var(--brand-orange)] transition-all";
const LABEL = "text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] block mb-1";
// The people fields keep the original form's smaller label.
const PEOPLE_LABEL = "text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-1";

export default function CreateProjectDialog({ onClose, onDone }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [existing, setExisting] = useState(null);
  const [description, setDescription] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [conceptUrl, setConceptUrl] = useState("");
  const [conceptLink, setConceptLink] = useState("");
  const [conceptFile, setConceptFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [leads, setLeads] = useState([]);
  const [members, setMembers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const joining = Boolean(existing);
  const canSubmit = !saving && (joining || name.trim().length > 0);

  const uploadConcept = async () => {
    if (!conceptFile) return;
    setUploading(true);
    try {
      const { uploadFile } = await import("@/lib/storage");
      const result = await uploadFile("project-files", `concepts/${Date.now()}-${conceptFile.name}`, conceptFile);
      if (result.success) setConceptUrl(result.url);
      else setError(t("adminMisc.projectsList.createFailed"));
    } catch {
      setError(t("adminMisc.projectsList.createFailed"));
    } finally {
      setUploading(false);
      setConceptFile(null);
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      const response = joining
        ? await fetch("/api/projects/join", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ project_id: existing.id }),
          })
        : await fetch("/api/projects", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: name.trim(),
              description: description || null,
              concept_note_url: conceptUrl || conceptLink || null,
              assigned_pm_ids: leads.map((person) => person.cid),
              member_ids: members.map((person) => person.cid),
              start_date: startDate || null,
              end_date: endDate || null,
              status: "Active",
            }),
          });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        const key = typeof data.error === "string" && data.error.startsWith("errors.") ? data.error : null;
        setError(key ? t(key) : t("adminMisc.projectsList.createFailed"));
        return;
      }
      onDone({
        mode: joining ? "joined" : "created",
        projectId: String(data.project_id),
        name: joining ? existing.name : name.trim(),
      });
    } catch {
      setError(t("errors.networkError"));
    } finally {
      setSaving(false);
    }
  };

  // Rendered into <body>: the host page's own kit (e.g. the staff `.stf`
  // styles) must not restyle the form, so it looks the same in every space.
  return createPortal(
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-project-title"
        className="card w-full max-w-lg flex flex-col max-h-[90vh] my-auto"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between shrink-0 px-5 pt-5 pb-3 border-b border-[var(--border-primary)]">
          <h2 id="create-project-title" className="text-sm font-black text-[var(--text-primary)] uppercase tracking-tight">
            {t("adminMisc.projectsList.createProject")}
          </h2>
          <button type="button" onClick={onClose} aria-label={t("common.close")} className="p-1 rounded-lg hover:bg-tertiary transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto flex-1 px-5 py-4">
          <ProjectNameField
            value={name}
            onChange={setName}
            selectedProject={existing}
            onSelectProject={setExisting}
          />

          {!joining && (
            <>
              <div>
                <label htmlFor="project-description" className={LABEL}>
                  {t("adminMisc.projectsList.description")}
                </label>
                <textarea
                  id="project-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t("adminMisc.projectsList.descriptionGoalsPlaceholder")}
                  rows={3}
                  className={`${INPUT} resize-none`}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="project-start-date" className={LABEL}>{t("adminMisc.projectsList.startDate")}</label>
                  <input id="project-start-date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={INPUT} />
                </div>
                <div>
                  <label htmlFor="project-end-date" className={LABEL}>{t("adminMisc.projectsList.endDate")}</label>
                  <input id="project-end-date" type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className={INPUT} />
                </div>
              </div>

              <div>
                <label htmlFor="project-concept-url" className={LABEL}>
                  {t("adminMisc.projectsList.conceptNote")}{" "}
                  <span className="font-normal">{t("adminMisc.projectsList.optional")}</span>
                </label>
                <p className="text-[10px] font-medium text-[var(--text-secondary)] mb-2">{t("adminMisc.projectsList.uploadOrLinkHint")}</p>
                <div className="space-y-2">
                  <div className="flex gap-2 items-center">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.txt,.png,.jpg"
                      aria-label={t("adminMisc.projectsList.upload")}
                      onChange={(event) => setConceptFile(event.target.files?.[0] || null)}
                      className="flex-1 text-[10px] text-[var(--text-secondary)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-[9px] file:font-black file:uppercase file:tracking-wider file:bg-[var(--brand-orange)] file:text-black file:cursor-pointer hover:file:brightness-110"
                    />
                    {conceptFile && (
                      <button type="button" onClick={uploadConcept} disabled={uploading} className="px-3 py-1.5 bg-[var(--brand-orange)] text-black rounded-lg text-[10px] font-bold uppercase tracking-widest disabled:opacity-30">
                        {uploading ? "..." : t("adminMisc.projectsList.upload")}
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 h-px bg-[var(--border-primary)]" />
                    <span className="text-[8px] text-[var(--text-secondary)] font-bold">{t("adminMisc.projectsList.or")}</span>
                    <div className="flex-1 h-px bg-[var(--border-primary)]" />
                  </div>
                  <input
                    id="project-concept-url"
                    type="url"
                    value={conceptLink}
                    onChange={(event) => setConceptLink(event.target.value)}
                    placeholder={t("adminMisc.projectsList.pasteLinkPlaceholder")}
                    className={INPUT}
                  />
                </div>
                {conceptUrl && (
                  <a href={conceptUrl} target="_blank" rel="noreferrer" className="text-[9px] text-[var(--brand-orange)] font-bold underline mt-1 inline-block">
                    {t("adminMisc.projectsList.viewUploadedConceptNote")}
                  </a>
                )}
              </div>

              <StaffPicker
                multiple
                labelClassName={PEOPLE_LABEL}
                label={t("adminMisc.projectsList.projectLeads")}
                value={leads}
                onChange={setLeads}
                excludeCids={members.map((person) => person.cid)}
              />
              <p className="-mt-2 text-[9px] font-medium text-slate-500">
                {t("common.projectPicker.leadHint")}
              </p>

              <StaffPicker
                multiple
                labelClassName={PEOPLE_LABEL}
                label={t("adminMisc.projectsList.collaboratorsCount", { count: members.length })}
                value={members}
                onChange={setMembers}
                excludeCids={leads.map((person) => person.cid)}
              />
            </>
          )}

          {error && (
            <p role="alert" className="text-[10px] font-bold text-rose-500">{error}</p>
          )}
        </div>

        <div className="flex gap-3 shrink-0 px-5 pb-5 pt-3 border-t border-[var(--border-primary)] bg-secondary/80 backdrop-blur">
          <button type="button" onClick={onClose} className="flex-1 btn btn-secondary py-3 text-[10px] font-black uppercase tracking-widest">
            {t("adminMisc.projectsList.cancel")}
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!canSubmit}
            className="flex-1 btn btn-primary py-3 text-[10px] font-black uppercase tracking-widest disabled:opacity-40"
          >
            {saving
              ? t("adminMisc.projectsList.creating")
              : joining
                ? existing.isMember
                  ? t("common.projectPicker.openProject")
                  : t("common.projectPicker.joinProject")
                : t("adminMisc.projectsList.createProject")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
