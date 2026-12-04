"use client";

import KpiCard from "@/components/ui/KpiCard";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FolderKanban, Plus, Users, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/hooks/useApi";
import { useSessionUser } from "@/lib/hooks/useSessionUser";
import { notify } from "@/components/shared/notify";
import CreateProjectDialog from "@/components/shared/projects/CreateProjectDialog";
import MyProjectsTable from "./MyProjectsTable";

// Module scope: the data hook keys its read on these.
const pickProjects = (payload) => (payload?.success ? payload.projects || [] : []);
const pickInvitations = (payload) => (payload?.success ? payload.invitations || [] : []);
const EMPTY = [];

/**
 * MY PROJECTS — the projects the signed-in staff member belongs to, and the
 * invitations waiting for an answer.
 *
 * Reads:   GET /api/projects?user_cid=…                     (the projects)
 *          GET /api/projects/invitations?invitee_id=…        (the pending invitations)
 * Writes:  POST /api/projects/invitations/respond            (accept / decline)
 * Accepting an invitation re-reads the projects, so the project the person just
 * joined is in the list without a reload.
 */
export default function ProjectsView() {
  const { t } = useI18n();
  const router = useRouter();
  const { cid } = useSessionUser();
  const [search, setSearch] = useState("");
  const [responding, setResponding] = useState(null);
  const [answered, setAnswered] = useState(() => new Set());
  const [creating, setCreating] = useState(false);

  const projectsRead = useApi(cid ? `/api/projects?user_cid=${encodeURIComponent(cid)}` : null, {
    defaultValue: EMPTY,
    transform: pickProjects,
    deps: [cid],
  });
  const invitationsRead = useApi(
    cid ? `/api/projects/invitations?invitee_id=${encodeURIComponent(cid)}&status=pending` : null,
    { defaultValue: EMPTY, transform: pickInvitations, deps: [cid] },
  );

  const projects = projectsRead.data;
  const invitations = invitationsRead.data.filter((invitation) => !answered.has(invitation.id));
  const loading = !cid || (projectsRead.loading && projects.length === 0);

  const respond = async (invitationId, action) => {
    setResponding(invitationId);
    try {
      const response = await fetch("/api/projects/invitations/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitation_id: invitationId, action }),
      });
      const data = await response.json();
      if (data.success) {
        setAnswered((previous) => new Set(previous).add(invitationId));
        if (action === "accept") projectsRead.refresh();
        invitationsRead.refresh();
      } else {
        notify("error", data.error || t("staffMisc.projects.failedToRespond"));
      }
    } catch {
      notify("error", t("staffMisc.projects.networkError"));
    } finally {
      setResponding(null);
    }
  };

  const needle = search.trim().toLowerCase();
  const visible = projects.filter(
    (project) => !needle || project.name?.toLowerCase().includes(needle) || (project.meta?.description || "").toLowerCase().includes(needle),
  );
  const isLead = (project) => project.members?.some((member) => member.user_cid === cid && member.role === "lead");

  const kpis = [
    [t("staffMisc.front.projects.kpiProjects"), projects.length],
    [t("staffMisc.front.projects.kpiLead"), projects.filter(isLead).length],
    [t("staffMisc.front.projects.kpiInvitations"), invitations.length],
    [t("staffMisc.projects.table.kpiTodo"), projects.reduce((sum, project) => sum + (Number(project.my_tasks?.todo) || 0), 0)],
  ];

  return (
    <div className="stf" style={{ paddingBottom: 60 }}>
      <div className="stf-head">
        <div>
          <h1 className="stf-title">{t("staffMisc.projects.title")}</h1>
          <p className="stf-sub">{t("staffMisc.projects.subtitle")}</p>
        </div>
        <button type="button" className="stf-btn pr" onClick={() => setCreating(true)}>
          <Plus size={14} /> {t("common.projectPicker.newProject")}
        </button>
      </div>

      {creating && (
        <CreateProjectDialog
          onClose={() => setCreating(false)}
          onDone={({ mode, name, projectId }) => {
            setCreating(false);
            projectsRead.refresh();
            notify(
              "success",
              t(mode === "joined" ? "common.projectPicker.joinedToast" : "adminMisc.projectsList.projectCreatedToast", { name }),
            );
            router.push(`/staff/projects/${projectId}`);
          }}
        />
      )}

      <div className="stf-grid">
        {kpis.map(([label, value]) => (
          <KpiCard key={label} label={label} value={value} icon={FolderKanban} loading={loading} />
        ))}
      </div>

      {invitations.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 14, margin: "0 0 10px", display: "flex", gap: 8, alignItems: "center" }}>
            <Users size={15} style={{ color: "var(--brand-orange)" }} />
            {t("staffMisc.projects.invitations", { count: invitations.length })}
          </h3>
          {invitations.map((invitation) => (
            <div key={invitation.id} className="stf-inv">
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 14 }}>{invitation.project_name || t("staffMisc.projects.defaultProject")}</b>
                <div className="stf-small">{t("staffMisc.projects.invitedYou")}</div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" className="stf-btn sm rj" disabled={responding === invitation.id} onClick={() => respond(invitation.id, "decline")}>
                  <X size={13} /> {t("staffMisc.projects.decline")}
                </button>
                <button type="button" className="stf-btn sm ok" disabled={responding === invitation.id} onClick={() => respond(invitation.id, "accept")}>
                  <Check size={13} /> {t("staffMisc.projects.accept")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="stf-bar">
        <input className="stf-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("common.search")} aria-label={t("common.search")} />
      </div>

      {loading ? (
        <div className="stf-empty">{t("common.loading")}</div>
      ) : visible.length === 0 ? (
        <div className="stf-card stf-empty">
          <FolderKanban size={30} />
          <b>{search ? t("common.noResults") : t("staffMisc.projects.noProjectsAssigned")}</b>
          {!search && <div className="stf-small">{t("staffMisc.projects.noProjectsHint")}</div>}
        </div>
      ) : (
        <MyProjectsTable
          projects={visible}
          isLead={isLead}
          onOpen={(project) => router.push(`/staff/projects/${project.id}`)}
        />
      )}
    </div>
  );
}
