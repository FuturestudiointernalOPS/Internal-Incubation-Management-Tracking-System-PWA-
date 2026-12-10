"use client";

import { Briefcase, Shield } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * MY PROJECTS — the table of the projects the staff member belongs to, laid out
 * like the Super Admin "All projects" table, with THEIR OWN progression in each
 * project: their tasks, how many are done, how many are left, and the share done.
 *
 * Rows come from GET /api/projects?user_cid=… (`my_tasks`, `active_blockers`).
 * Status changes (pause, complete, archive) stay with the Super Admin: a row
 * opens the project.
 */

const STATUS_LABELS = {
  Active: "staffMisc.projects.statusActive",
  Completed: "staffMisc.projects.statusCompleted",
  Paused: "staffMisc.projects.statusPaused",
};
const STATUS_STYLE = {
  Active: "bg-emerald-500/10 text-emerald-500",
  Completed: "bg-purple-500/10 text-purple-500",
  Paused: "bg-amber-500/10 text-amber-500",
};
const PRIORITY_STYLE = {
  critical: "bg-red-500/10 text-red-400",
  high: "bg-amber-500/10 text-amber-400",
  medium: "bg-blue-500/10 text-blue-400",
  low: "bg-slate-500/10 text-slate-400",
};
const TH = "p-4 text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]";

export default function MyProjectsTable({ projects, isLead, onOpen }) {
  const { t, lang } = useI18n();
  const shortDate = (value) =>
    value ? new Date(value).toLocaleDateString(lang, { month: "short", day: "numeric" }) : "—";

  return (
    <div className="card !p-0 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--border-primary)]">
              <th className={`text-left ${TH}`}>{t("adminMisc.projectsList.project")}</th>
              <th className={`text-center ${TH}`}>{t("adminMisc.projectsList.status")}</th>
              <th className={`text-center ${TH}`}>{t("adminMisc.projectsList.priority")}</th>
              <th className={`text-center ${TH}`}>{t("staffMisc.projects.table.myTasks")}</th>
              <th className={`text-center ${TH}`}>{t("staffMisc.projects.table.done")}</th>
              <th className={`text-center ${TH}`}>{t("staffMisc.projects.table.todo")}</th>
              <th className={`text-center ${TH}`}>{t("adminMisc.projectsList.blockers")}</th>
              <th className={`text-center ${TH}`}>{t("staffMisc.projects.table.myProgress")}</th>
              <th className={`text-center ${TH}`}>{t("adminMisc.projectsList.start")}</th>
              <th className={`text-center ${TH}`}>{t("adminMisc.projectsList.end")}</th>
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {projects.map((project) => {
              const mine = project.my_tasks || {};
              const progress = Number(mine.progress) || 0;
              const blockers = Number(project.active_blockers) || 0;
              const priority = String(project.priority || "medium").toLowerCase();
              return (
                <tr
                  key={project.id}
                  className="border-b border-divider/50 hover:bg-white/5 transition-colors cursor-pointer"
                  onClick={() => onOpen(project)}
                >
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-[var(--bg-primary)] border border-[var(--border-primary)] flex items-center justify-center text-[var(--brand-orange)]">
                        <Briefcase className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold uppercase tracking-tight text-[var(--text-primary)]">{project.name}</p>
                        <p className="text-[10px] font-medium text-[var(--text-secondary)]">
                          {isLead(project) ? t("staffMisc.projects.youAreLead") : t("staffMisc.projects.member")}
                        </p>
                        {project.meta?.description && (
                          <p className="text-[10px] text-[var(--text-secondary)] truncate max-w-[220px]" title={project.meta.description}>
                            {project.meta.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="text-center p-4">
                    <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded ${STATUS_STYLE[project.status] || "bg-slate-500/10 text-slate-400"}`}>
                      {STATUS_LABELS[project.status] ? t(STATUS_LABELS[project.status]) : project.status}
                    </span>
                  </td>
                  <td className="text-center p-4">
                    <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded ${PRIORITY_STYLE[priority] || PRIORITY_STYLE.medium}`}>
                      {t(`staffMisc.projects.priority.${PRIORITY_STYLE[priority] ? priority : "medium"}`)}
                    </span>
                  </td>
                  <td className="text-center p-4">
                    <span className="text-sm font-black">{Number(mine.total) || 0}</span>
                  </td>
                  <td className="text-center p-4">
                    <span className="text-sm font-black text-emerald-500">{Number(mine.completed) || 0}</span>
                  </td>
                  <td className="text-center p-4">
                    <span className={`text-sm font-black ${Number(mine.todo) > 0 ? "text-[var(--brand-orange)]" : "text-slate-500"}`}>
                      {Number(mine.todo) || 0}
                    </span>
                  </td>
                  <td className="text-center p-4">
                    <div className="flex items-center justify-center gap-1">
                      <Shield className={`w-3 h-3 ${blockers > 0 ? "text-rose-500" : "text-slate-600"}`} />
                      <span className={`text-sm font-black ${blockers > 0 ? "text-rose-500" : "text-slate-600"}`}>{blockers}</span>
                    </div>
                  </td>
                  <td className="p-4">
                    <div className="flex items-center gap-3 min-w-[120px]">
                      <div className="flex-1 h-2 bg-[var(--bg-primary)] rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                      </div>
                      <span className="text-[10px] font-medium text-[var(--text-secondary)] w-8 text-right">{progress}%</span>
                    </div>
                  </td>
                  <td className="text-center p-4">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)]">{shortDate(project.start_date)}</span>
                  </td>
                  <td className="text-center p-4">
                    <span className="text-[10px] font-bold text-[var(--text-secondary)]">{shortDate(project.end_date)}</span>
                  </td>
                  <td className="text-center p-4">
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpen(project);
                      }}
                      className="stf-btn sm"
                    >
                      {t("staffMisc.projects.view")}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
