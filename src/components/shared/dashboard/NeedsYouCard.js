"use client";

import { useState } from "react";
import { ChevronDown, Check, CheckCircle2, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { timeLabel } from "@/components/shared/calendar/calendarModel";

const initial = (name) => String(name || "?").trim().charAt(0).toUpperCase() || "?";
/** Each fold shows at most this many rows; the rest sit behind "See all". */
const PREVIEW = 2;

/**
 * A folded block (closed on arrival). The header always shows what is inside
 * (a count) so a closed fold still tells the person whether it needs them.
 */
function Fold({ title, count, tone = "", children }) {
  return (
    <details className="stf-fold">
      <summary>
        <span>{title}</span>
        <span className={`stf-tag ${tone}`}>{count}</span>
        <ChevronDown size={15} className="stf-fold-chev" aria-hidden="true" />
      </summary>
      <div className="stf-fold-body">{children}</div>
    </details>
  );
}

/** Renders the first rows of a list, and the rest behind a "See all (n)" toggle. */
function Limited({ rows }) {
  const { t } = useI18n();
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, PREVIEW);
  return (
    <>
      {shown}
      {rows.length > PREVIEW && (
        <button type="button" className="stf-link-btn" onClick={() => setAll(!all)}>
          {all ? t("staffMisc.front.dashboard.showLess") : t("staffMisc.front.dashboard.seeAll", { count: rows.length })}
        </button>
      )}
    </>
  );
}

/**
 * NEEDS YOU TODAY — today's tasks, blockers, meetings (and tasks handed to the
 * person, when there are any), each in its own closed fold showing at most two rows.
 */
export default function NeedsYouCard({
  tasks,
  blockers,
  meetings,
  assignments,
  busyTask,
  resolvingId,
  actionId,
  onToggleTask,
  onAddTask,
  onAddMeeting,
  onResolve,
  onAssignmentAction,
  onOpenTasks,
  onOpenBlockers,
}) {
  const { t, lang } = useI18n();
  const late = tasks.filter((task) => task.status !== "completed" && task.late).length;
  const open = tasks.filter((task) => task.status !== "completed").length;
  const waiting = assignments.filter((task) => task.status === "pending").length;

  const taskRows = tasks.map((task) => (
    <div key={task.id} className={`stf-row${task.status === "completed" ? " dn" : ""}`}>
      <input
        type="checkbox"
        checked={task.status === "completed"}
        disabled={busyTask === task.id}
        aria-label={task.title}
        onChange={(event) => onToggleTask(task, event.target.checked)}
      />
      <span className="tt">{task.title}</span>
      {task.late && <span className="stf-tag r">{t("staffMisc.front.dashboard.late")}</span>}
      {task.priority && task.priority !== "medium" && !task.late && (
        <span className={`stf-tag ${task.priority === "critical" ? "r" : "w"}`}>{task.priority}</span>
      )}
    </div>
  ));

  const blockerRows = blockers.map((blocker) => (
    <div key={blocker.id} className="stf-row">
      <div style={{ minWidth: 0 }}>
        <b style={{ fontSize: 13 }}>{blocker.title}</b>
        <div className="sec">
          {blocker.task_title}
          {blocker.severity ? ` · ${blocker.severity}` : ""}
        </div>
      </div>
      {/* Only the blocker's creator may resolve it: a reader who cannot gets no button. */}
      {onResolve && (
        <button type="button" className="stf-btn sm ok" style={{ marginLeft: "auto" }} disabled={resolvingId === blocker.id} onClick={() => onResolve(blocker.id)}>
          <Check size={13} /> {resolvingId === blocker.id ? "…" : t("staffMisc.front.dashboard.resolve")}
        </button>
      )}
    </div>
  ));

  const meetingRows = meetings.map((meeting) => (
    <div key={meeting.uid} className="stf-row">
      <div style={{ minWidth: 0 }}>
        <b style={{ fontSize: 13 }}>{meeting.title}</b>
        {meeting.place && <div className="sec">{meeting.place}</div>}
      </div>
      <span className="mo">{meeting.allDay ? t("staffMisc.front.calendar.allDay") : timeLabel(meeting.start)}</span>
    </div>
  ));

  const assignmentRows = assignments.map((task) => {
    const isPending = task.status === "pending";
    // Who handed the task over: the latest accepted assigner, else its creator.
    const assigner = task.assigned_by_name || task.user_name;
    return (
      <div key={task.id} className="stf-row" style={{ alignItems: "flex-start" }}>
        <span className="stf-av" style={{ margin: 0, width: 28, height: 28 }} title={assigner || undefined}>{initial(assigner)}</span>
        <div style={{ minWidth: 0 }}>
          <b style={{ fontSize: 13 }}>{task.title}</b>
          {assigner && (
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--brand-orange)" }}>
              {t("common.assignedBy", { name: assigner })}
            </div>
          )}
          <div className="sec">
            {task.project_name ? t("common.inProject", { name: task.project_name }) : ""}
            {task.project_name && task.end_date ? " · " : ""}
            {task.end_date ? `${t("common.due")} ${new Date(task.end_date).toLocaleDateString(lang)}` : ""}
          </div>
        </div>
        <span style={{ marginLeft: "auto", display: "flex", gap: 6, flex: "none" }}>
          {isPending ? (
            <>
              <button type="button" className="stf-btn sm ok" disabled={actionId === task.id} onClick={() => onAssignmentAction(task.id, "accepted")}>
                {actionId === task.id ? "…" : t("common.accept")}
              </button>
              <button type="button" className="stf-btn sm rj" disabled={actionId === task.id} onClick={() => onAssignmentAction(task.id, "declined")}>
                {t("common.decline")}
              </button>
            </>
          ) : (
            <button type="button" className="stf-btn sm" disabled={actionId === task.id} onClick={() => onAssignmentAction(task.id, "completed_assignment")}>
              {actionId === task.id ? "…" : t("common.complete")}
            </button>
          )}
        </span>
      </div>
    );
  });

  return (
    <div className="stf-card">
      <h3>
        <CheckCircle2 size={16} />
        {t("staffMisc.front.dashboard.needsYou")}
        <span className={`stf-tag ${late ? "r" : open ? "o" : "g"}`} style={{ marginLeft: "auto" }}>
          {late ? t("staffMisc.front.dashboard.lateCount", { count: late }) : open ? t("staffMisc.front.dashboard.openCount", { count: open }) : t("staffMisc.front.dashboard.allDone")}
        </span>
      </h3>

      <Fold title={t("staffMisc.front.dashboard.todayTasks")} count={tasks.length} tone={late ? "r" : "b"}>
        {tasks.length === 0 ? <div className="stf-empty-line">{t("staffMisc.front.dashboard.noTasksToday")}</div> : <Limited rows={taskRows} />}
        <div className="stf-fold-actions">
          <button type="button" className="stf-btn sm" onClick={onAddTask}>
            <Plus size={13} /> {t("staffMisc.front.dashboard.addTask")}
          </button>
          <button type="button" className="stf-btn sm" onClick={onOpenTasks}>
            {t("staffMisc.front.dashboard.allTasks")}
          </button>
        </div>
      </Fold>

      <Fold title={t("staffMisc.front.dashboard.blockers")} count={blockers.length} tone={blockers.length ? "w" : "g"}>
        {blockers.length === 0 ? <div className="stf-empty-line">{t("staffMisc.front.dashboard.noBlockers")}</div> : <Limited rows={blockerRows} />}
        <div className="stf-fold-actions">
          <button type="button" className="stf-btn sm" onClick={onOpenBlockers}>
            {t("staffMisc.front.dashboard.allBlockers")}
          </button>
        </div>
      </Fold>

      <Fold title={t("staffMisc.front.dashboard.todayMeetings")} count={meetings.length} tone="b">
        {meetings.length === 0 ? <div className="stf-empty-line">{t("staffMisc.front.dashboard.noMeetingsToday")}</div> : <Limited rows={meetingRows} />}
        <div className="stf-fold-actions">
          <button type="button" className="stf-btn sm" onClick={onAddMeeting}>
            <Plus size={13} /> {t("staffMisc.front.dashboard.schedule")}
          </button>
        </div>
      </Fold>

      {assignments.length > 0 && (
        <Fold title={t("dashboard.assignedToMe")} count={waiting ? `${waiting} ${t("dashboard.awaitingAction")}` : assignments.length} tone="w">
          <Limited rows={assignmentRows} />
        </Fold>
      )}
    </div>
  );
}
