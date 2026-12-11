"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n";
import { useSessionUser } from "@/lib/hooks/useSessionUser";
import { useDialogs } from "@/components/ui/DialogProvider";
import { notify } from "@/lib/notify";
import { Loader2, Rocket, Calendar, Route, StickyNote, FolderKanban, FolderOpen, Building2, FileText } from "lucide-react";
import VenturePageHeader from "@/components/shared/ventures/console/VenturePageHeader";
import VentureNotesPanel from "@/components/shared/ventures/console/VentureNotesPanel";
import JourneyManagerPanel from "@/components/shared/ventures/console/JourneyManagerPanel";
import CoachSessionPanel from "@/components/shared/ventures/console/CoachSessionPanel";
import AppTabs from "@/components/ui/AppTabs";
import RecurringSchedulePanel from "@/components/ventures/sessions/RecurringSchedulePanel";
import HandbookButton from "@/components/ventures/handbook/HandbookModal";
import VentureDataRoom from "@/components/shared/ventures/console/data-room/VentureDataRoom";
import VentureProfileReadOnly from "@/components/shared/ventures/console/VentureProfileReadOnly";
import CockpitMetrics from "@/components/shared/ventures/console/cockpit/CockpitMetrics";
import CockpitDecisions from "@/components/shared/ventures/console/cockpit/CockpitDecisions";
import CockpitSnapshot from "@/components/shared/ventures/console/cockpit/CockpitSnapshot";
import ProjectsWorkItemsView from "@/components/shared/ventures/console/projects/ProjectsWorkItemsView";
import VentureTimelineView from "@/components/shared/ventures/console/timeline/VentureTimelineView";
import VenturePeoplePanel from "@/components/shared/ventures/console/projects/VenturePeoplePanel";
import ProjectReminderEmailsView from "@/components/shared/ventures/console/projects/ProjectReminderEmailsView";
import DocumentTypeManager from "@/components/shared/ventures/console/DocumentTypeManager";
import VentureReportingCharts from "@/components/shared/ventures/console/reporting/VentureReportingCharts";
import { useApi } from "@/lib/hooks/useApi";
import { VentureWorkspace } from "@/components/shared/ventures/console/workspace/VentureContext";
import { RoadmapReadinessCard } from "@/components/shared/ventures/console/workspace/tabs/GrowthTabs";
import { pickInvestmentReadiness } from "@/components/shared/ventures/workspace/ventureScreenModel";
import { cardStyle } from "@/components/shared/ventures/workspace/ventureScreenHelpers";

/**
 * Staff → Ventures → [Venture] — staff workspace (Phase 3).
 *
 * The staff member sees ONLY Ventures they are assigned to (server-enforced).
 * The page surfaces their own responsibilities/scopes plus read panes for the
 * areas their responsibility profile allows (server remains authoritative).
 */
/**
 * The Venture Manager workspace, organized into tabs exactly like the Super
 * Admin venture hub (same tab bar pattern, same order of ideas): the manager
 * lands on Overview and switches to Journey / Tasks / Sessions / Notes / Plan
 * without scrolling through one long page.
 *
 * Tasks sits directly after Journey because it IS the next level down —
 * Journey → Milestone → Task — and because assignment is a manager's act: the
 * person running the Venture is the person who knows who should do the work.
 */
const TABS = [
  { id: "overview", label: "venture.overview", icon: Rocket },
  { id: "journey", label: "venture.journey", icon: Route },
  // The Project lens on the work: every milestone, task (activity) and
  // deliverable in one row each. It replaced the separate Tasks tab — tasks are
  // its "Tasks" type filter — so everyone on the Venture sees its Work view; the
  // Timeline, People and Sent emails stay with the Venture Manager.
  { id: "projects", label: "venture.projects.pageTitle", icon: FolderKanban },
  { id: "sessions", label: "venture.sessions", icon: Calendar },
  { id: "notes", label: "venture.notes", icon: StickyNote },
  // The Data Room is the venture's confidential fundraising / due-diligence
  // document set (including the material shared with granted investors).
  { id: "dataRoom", label: "dataRoom.title", icon: FolderOpen },
  // The documents this Venture's bank asks for. It used to answer to its own
  // address; it is a view of the Venture now (docs/ADDRESS_CONTRACT.md, W3).
  { id: "document-types", label: "vadmin.detail.documentTypes", icon: FileText, leadManagerOnly: true },
  // The profile the founders fill in, read-only: the Venture Manager follows the
  // Venture without owning its record.
  { id: "profile", label: "vadmin.detail.profile", icon: Building2, leadManagerOnly: true },
];

const SESSIONS_PER_PAGE = 10;

export default function StaffVentureWorkspace() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const { prompt } = useDialogs();

  const [venture, setVenture] = useState(null);
  const [myRoles, setMyRoles] = useState([]);
  const [myAccess, setMyAccess] = useState(null);
  const [members, setMembers] = useState([]);
  const [sessions, setSessions] = useState([]);
  // Sessions are read in two tabs — still to come, and already over — and each
  // list grows one page at a time.
  const [sessionsView, setSessionsView] = useState("upcoming");
  const [shownSessions, setShownSessions] = useState(SESSIONS_PER_PAGE);
  const [now] = useState(() => Date.now());
  const [reviewQueue, setReviewQueue] = useState([]);
  const [queueLoading, setQueueLoading] = useState(true);
  // Coach tint: who is viewing, and title maps used to render each session's
  // operational context (Journey stage · milestone · task) in the Sessions pane.
  //
  // The viewer's identity comes from the shell's session cache rather than from
  // the browser's stored copy, so no effect writes it. It arrives a moment after
  // the first paint, and until then no session claims to be coached by this
  // person — the same "not known yet" state the coach-name fallback already
  // handled.
  const { user, cid } = useSessionUser();
  const myCid = cid;
  const myName = user?.name || user?.full_name || "";
  const [stageNameById, setStageNameById] = useState({});
  const [milestoneTitleById, setMilestoneTitleById] = useState({});
  const [taskTitleById, setTaskTitleById] = useState({});
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  // The old Tasks tab now lives in Projects → Work items, filtered on tasks: an
  // old ?tab=tasks link lands there instead of falling back to Overview.
  const rawTab = String(searchParams?.get("tab") || "");
  const tabFromUrl = rawTab === "tasks" ? "projects" : rawTab;
  const typeFromUrl = searchParams?.get("type");
  const initialKind =
    rawTab === "tasks" ? "activity" : ["milestone", "activity", "deliverable"].includes(typeFromUrl) ? typeFromUrl : "all";
  // A portfolio holder (the explicit `ventures.view_all` / `ventures.edit_all`
  // rights) has no assignment row on the Venture, so the assignment-derived
  // answer alone would hide the manager tabs from someone the server lets
  // through. `my-access` reports the SAME verdict the routes use, so the page
  // and the API cannot disagree.
  const hasUnscopedAuthority =
    myAccess?.capabilities?.view?.decision === "portfolio" ||
    myAccess?.capabilities?.edit?.decision === "portfolio" ||
    myAccess?.capabilities?.view?.decision === "super-admin" ||
    myAccess?.capabilities?.edit?.decision === "super-admin";
  const isLeadManager =
    myRoles.some((role) => role.responsibility_code === "venture_manager") ||
    hasUnscopedAuthority;
  // A tab the viewer is not entitled to is not a tab they can stand on: a
  // hand-typed ?tab=projects falls back to Overview instead of an empty pane.
  // (The SERVER is still the authority — this only decides what is rendered.)
  const visibleTabs = TABS.filter((tab) => !tab.leadManagerOnly || isLeadManager);
  const activeTab = visibleTabs.some((tab) => tab.id === tabFromUrl) ? tabFromUrl : "overview";

  // Roadmap progress, shown in the Journey tab. `investment` is retired — an old
  // ?tab=investment is not in TABS, so it falls back to Overview.
  const readinessTabs = activeTab === "journey";
  const { data: investmentReadiness } = useApi(
    readinessTabs ? `/api/ventures/${id}/investment-readiness` : null,
    { defaultValue: null, transform: pickInvestmentReadiness, deps: [id, activeTab] },
  );

  const projectsView = (() => {
    // Timeline and Sent emails are the Venture Manager's; everyone else has Work.
    if (!isLeadManager) return "work";
    const view = searchParams?.get("view");
    if (view === "timeline") return "timeline";
    // The Venture's sent reminders are a view of the Projects pane: the old
    // /emails address lands here on ?tab=projects&view=emails.
    if (view === "emails") return "emails";
    return "work";
  })();
  const selectProjectsView = (next) => {
    const params = new URLSearchParams(searchParams?.toString?.() || "");
    if (next === "work") params.delete("view");
    else params.set("view", next);
    router.replace(`/staff/lead-manager/ventures/${id}?${params.toString()}`, { scroll: false });
  };

  const selectTab = (tabId) => {
    const params = new URLSearchParams(searchParams?.toString?.() || "");
    params.set("tab", tabId);
    router.replace(`/staff/lead-manager/ventures/${id}?${params.toString()}`, { scroll: false });
  };

  // Attention: submissions awaiting this staff member's review (Coach view).
  const loadReviewQueue = useCallback(async () => {
    try {
      const response = await fetch(`/api/ventures/${id}/submissions/review-queue`);
      const data = await response.json();
      if (data.success) setReviewQueue(data.items || []);
    } catch (_) {}
    finally { setQueueLoading(false); }
  }, [id]);

  const decideSubmission = async (item, decision) => {
    const comment =
      decision === "changes_requested"
        ? (await prompt({ message: t("staff.ventureReview.commentPrompt"), required: false })) || ""
        : "";
    try {
      const response = await fetch(`/api/ventures/${id}/tasks/${item.task_id}/submissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "review", submission_id: item.submission_id, decision, comment: comment || null }),
      });
      const data = await response.json();
      if (data.success) await loadReviewQueue();
      else notify("error", data.error || t("staff.ventureReview.reviewFailed"));
    } catch (_) {
      notify("error", t("staff.ventureReview.reviewFailed"));
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const [ventureResponse, rolesResponse, membersResponse, tasksResponse, sessionsResponse, accessResponse] = await Promise.all([
          fetch(`/api/ventures/${id}`),
          fetch(`/api/ventures/assigned?venture=${id}`),
          fetch(`/api/ventures/${id}/members`),
          fetch(`/api/ventures/${id}/tasks`),
          fetch(`/api/ventures/${id}/sessions`),
          // Optional: it only widens the tabs for a portfolio holder. A failed
          // read must not take the whole workspace down with it.
          fetch(`/api/ventures/${id}/my-access`).catch(() => null),
        ]);
        const ventureData = await ventureResponse.json();
        const rolesData = await rolesResponse.json();
        const membersData = await membersResponse.json();
        const tasksData = await tasksResponse.json();
        const sessionsData = await sessionsResponse.json();
        const accessData = accessResponse
          ? await accessResponse.json().catch(() => null)
          : null;
        if (!ventureData.success) { setNotFound(true); return; }
        setVenture(ventureData.venture);
        setMyRoles((rolesData.assignments || []).filter((role) => role.venture_id === id));
        setMyAccess(accessData?.success ? accessData : null);
        setMembers((membersData.members || membersData.rows || []));
        const fullTasks = tasksData.tasks || [];
        const taskMap = {};
        for (const task of fullTasks) if (task.id != null && task.title) taskMap[String(task.id)] = task.title;
        setTaskTitleById(taskMap);
        setSessions(sessionsData.sessions || sessionsData.coaching_sessions || []);
        loadReviewQueue();
      } catch (error) {
        console.error("Failed to load staff venture workspace:", error);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, loadReviewQueue]);

  // Coach tint: the sessions list payload carries only soft context ids, so
  // Journey stage/milestone titles come from the same journey read the
  // JourneyManager uses (names are never invented client-side).
  useEffect(() => {
    (async () => {
      try {
        const response = await fetch(`/api/ventures/${id}/journey`);
        const data = await response.json();
        if (!data.success || !Array.isArray(data.stages)) return;
        const stageMap = {};
        const milestoneMap = {};
        for (const stage of data.stages) {
          if (stage.id) stageMap[String(stage.id)] = stage.name;
          for (const milestone of stage.milestones || []) {
            if (milestone.id && milestone.title) milestoneMap[String(milestone.id)] = milestone.title;
          }
        }
        setStageNameById(stageMap);
        setMilestoneTitleById(milestoneMap);
      } catch (_) {}
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--brand-orange)]" />
      </div>
    );
  }

  if (notFound || !venture) {
    return (
      <div className="p-6 max-w-3xl mx-auto text-center py-16">
        <p className="text-sm font-bold text-[var(--text-primary)]">{t("staff.ventureWorkspace.unavailable")}</p>
        <p className="text-xs text-slate-500 mt-1">
          {t("staff.ventureWorkspace.unavailableHint")}
        </p>
        <button
          onClick={() => router.push("/staff/lead-manager/ventures")}
          className="mt-4 px-4 py-2 bg-[var(--brand-orange)] text-black rounded-xl text-[9px] font-black uppercase tracking-widest"
        >
          {t("staff.ventureWorkspace.backToMyVentures")}
        </button>
      </div>
    );
  }

  const displayName = venture.company_name || venture.name || t("venture.label");

  // A session stays "to come" until it ENDS. The next one leads that list; the
  // most recent one leads the past.
  const startOf = (session) => new Date(session.start_utc || session.start_time || 0).getTime();
  const endOf = (session) => new Date(session.end_utc || session.end_time || 0).getTime() || startOf(session);
  const sessionLists = {
    upcoming: sessions.filter((session) => endOf(session) >= now).sort((a, b) => startOf(a) - startOf(b)),
    past: sessions.filter((session) => endOf(session) < now).sort((a, b) => startOf(b) - startOf(a)),
  };
  const listedSessions = sessionLists[sessionsView];

  return (
    <div className="p-6 space-y-6 w-full max-w-none">
      <VenturePageHeader
        displayName={displayName}
        brandColor={venture.branding?.color}
        ventureId={venture.venture_id}
        status={venture.status}
        logoUrl={venture.logo_url}
        metaItems={[
          t(`venture.stages.${venture.business_stage || "idea"}`),
          venture.industry,
          venture.country,
        ]}
      />

      {/* The viewer's mandate, kept as one line rather than a card: the full
          responsibility and its scope stay in the tooltip. */}
      {(myRoles.length > 0 || hasUnscopedAuthority) && (
        <div className="-mt-2 flex flex-wrap items-center gap-2">
          {hasUnscopedAuthority && (
            <span className="rounded-lg bg-brand-orange/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-[var(--brand-orange)]">
              {t("staff.ventureWorkspace.portfolioAuthority")}
            </span>
          )}
          {myRoles.map((role) => {
            const scope =
              role.scope_type && role.scope_type !== "venture_wide"
                ? ` · ${role.scope_type}${role.scope_ref_id ? `: ${role.scope_ref_id}` : ""}`
                : "";
            const label = role.responsibility_name || role.responsibility_code;
            return (
              <span
                key={role.id}
                title={`${label}${scope}`}
                className="rounded-lg bg-brand-orange/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-widest text-[var(--brand-orange)]"
              >
                {t("staff.ventureWorkspace.myRole")}: {label}
              </span>
            );
          })}
        </div>
      )}

      {/* Tabs — same bar as the Super Admin venture hub, for consistency.
          The handbook is pinned at the right of this bar so it is one click away
          on every tab of THIS venture, and it opens as a popup: a manager reads
          a page and carries on without leaving the screen. */}
      <div className="flex items-center gap-2 border-b border-[var(--border-primary)]">
        <div className="flex gap-1 overflow-x-auto scrollbar-thin flex-1">
          {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              className={`px-5 py-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 whitespace-nowrap ${
                isActive
                  ? "border-[var(--brand-orange)] text-[var(--brand-orange)]"
                  : "border-transparent text-slate-500 hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {t(tab.label)}
            </button>
          );
        })}
        </div>
        <HandbookButton className="shrink-0 mr-1" />
      </div>

      {activeTab === "overview" && (
      <>
      {/* Four figures first: where the work is, what waits on this person, what is
          late, what is next. Each one is a filter link into the tab that holds it. */}
      <CockpitMetrics ventureId={id} reviewCount={reviewQueue.length} onNavigate={selectTab} />

      {/* Two zones: what waits on this person, and the few facts that place the
          Venture. The roster, roadmap and calendar have their own tabs — the
          Overview no longer repeats them. */}
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CockpitDecisions items={reviewQueue} loading={queueLoading} onDecide={decideSubmission} />
        </div>
        <CockpitSnapshot members={members} sessions={sessions} />
      </div>

      {/* The founder's own reporting charts, unmodified: the manager follows the
          Venture against the numbers the Venture actually reported. */}
      <VentureReportingCharts ventureId={id} />

      </>
      )}

      {activeTab === "sessions" && <RecurringSchedulePanel ventureId={id} />}

      {activeTab === "sessions" && (
        <div className="card">
          <h3 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-[var(--brand-orange)]" /> {t("venture.sessions")} ({sessions.length})
          </h3>
          <div className="mb-3">
            <AppTabs
              tabs={["upcoming", "past"].map((view) => ({
                id: view,
                label: t(`venture.coach.tabs.${view}`),
                count: sessionLists[view].length,
              }))}
              activeTab={sessionsView}
              onTabChange={(view) => {
                setSessionsView(view);
                setShownSessions(SESSIONS_PER_PAGE);
              }}
            />
          </div>
          {listedSessions.length === 0 ? (
            <p className="text-xs text-slate-500">{t("staff.ventureWorkspace.noSessions")}</p>
          ) : (
            <div className="space-y-2">
              {listedSessions.slice(0, shownSessions).map((session) => (
                <CoachSessionPanel
                  key={session.id}
                  session={session}
                  ventureId={id}
                  myCid={myCid}
                  myName={myName}
                  stageNameById={stageNameById}
                  milestoneTitleById={milestoneTitleById}
                  taskTitleById={taskTitleById}
                />
              ))}
              {listedSessions.length > shownSessions && (
                <div className="flex justify-center pt-2">
                  <button type="button" className="stf-btn" onClick={() => setShownSessions((count) => count + SESSIONS_PER_PAGE)}>
                    {t("common.showMore")}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === "journey" && (
        <VentureWorkspace.Provider value={{ investmentReadiness, cardStyle }}>
          <div className="space-y-4">
            <RoadmapReadinessCard />
            <JourneyManagerPanel ventureId={id} />
          </div>
        </VentureWorkspace.Provider>
      )}

      {/* Projects — the same read the Super Admin's venture "Project" page shows.
          The server gate is `ventures.view` + venture scope, which already admits
          the Venture's own Venture Manager; this is the surface that was missing. */}
      {activeTab === "projects" && isLeadManager && projectsView !== "emails" && (
        <div className="flex gap-2 mb-5" role="tablist">
          {["work", "timeline"].map((option) => (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={projectsView === option}
              onClick={() => selectProjectsView(option)}
              className={`stf-btn ${projectsView === option ? "pr" : ""}`}
            >
              {t(option === "work" ? "venture.projects.viewWork" : "venture.projects.viewTimeline")}
            </button>
          ))}
        </div>
      )}

      {activeTab === "projects" && isLeadManager && projectsView === "timeline" && (
        <VentureTimelineView id={id} embedded />
      )}

      {activeTab === "projects" && projectsView === "work" && (
        // WHO the work stands on: the same linking the Super Admin's Project page
        // offers, opened from beside the Work items heading (Venture Manager only).
        <ProjectsWorkItemsView
          key={initialKind}
          ventureId={id}
          initialKind={initialKind}
          emailsHref={isLeadManager ? `/staff/lead-manager/ventures/${id}?tab=projects&view=emails` : null}
          people={isLeadManager ? <VenturePeoplePanel ventureId={id} embedded /> : null}
        />
      )}

      {activeTab === "projects" && isLeadManager && projectsView === "emails" && (
        <div className="mx-auto max-w-6xl pb-20">
          <ProjectReminderEmailsView
            ventureId={id}
            backHref={`/staff/lead-manager/ventures/${id}?tab=projects`}
          />
        </div>
      )}


      {activeTab === "dataRoom" && <VentureDataRoom ventureId={id} />}

      {activeTab === "document-types" && isLeadManager && (
        <DocumentTypeManager ventureId={id} backHref={`/staff/lead-manager/ventures/${id}`} />
      )}

      {activeTab === "notes" && <VentureNotesPanel ventureId={id} />}

      {activeTab === "profile" && <VentureProfileReadOnly venture={venture} />}
    </div>
  );
}
