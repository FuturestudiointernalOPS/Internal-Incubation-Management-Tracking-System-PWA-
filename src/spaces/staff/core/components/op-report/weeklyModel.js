/**
 * Weekly work — pure derivations.
 *
 * One week is the unit of this screen: the stand-up plans it, the retro reviews
 * it and the summary explains it. Nothing here renders, fetches or writes; the
 * three views read the same week's tasks through these helpers, so the figures
 * on one tab can never disagree with another.
 */

import {
  operationTotals,
  recentWeeks,
  regularity,
  weekRecord,
} from "@/components/shared/dashboardModel";

/** The Monday that starts ISO week `week` in `year`, at local midnight. */
export function weekStart(week, year) {
  const jan4 = new Date(year, 0, 4);
  const day = jan4.getDay() || 7; // Sunday (0) counts as the seventh day.
  const monday = new Date(year, 0, 4 - day + 1);
  monday.setDate(monday.getDate() + (week - 1) * 7);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

/** The Monday and Sunday that bound the week. */
export function weekRange(week, year) {
  const start = weekStart(week, year);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  return { start, end };
}

/** The week as a short range, e.g. "1 Dec – 7 Dec". */
export function formatWeekRange(week, year, lang = "en") {
  const { start, end } = weekRange(week, year);
  const sameYear = start.getFullYear() === end.getFullYear();
  const format = (date) =>
    date.toLocaleDateString(lang, {
      day: "numeric",
      month: "short",
      ...(sameYear ? {} : { year: "numeric" }),
    });
  return `${format(start)} – ${format(end)}`;
}

/** The stored report's state, as the screen names it. */
export function requestState(report) {
  const status = report?.status;
  if (status === "submitted") return "submitted";
  if (status === "draft") return "draft";
  return "none";
}

/** The tone that matches a request state. */
export function requestTone(state) {
  return state === "submitted" ? "g" : state === "draft" ? "w" : "o";
}

const sameWeek = (task, week, year) =>
  Number(task.created_week) === Number(week) &&
  Number(task.created_year) === Number(year);

const byId = (left, right) => String(left.id) < String(right.id) ? -1 : 1;

const byCreated = (left, right) => {
  const leftTime = new Date(left.created_at || 0).getTime();
  const rightTime = new Date(right.created_at || 0).getTime();
  return leftTime - rightTime || byId(left, right);
};

/** Active blockers on a task, whatever case the stored status uses. */
export function activeBlockers(task) {
  return (task?.blockers || []).filter(
    (blocker) => String(blocker.status || "").toLowerCase() === "active",
  );
}

/** Blockers on a task, resolved and open. */
export function allBlockers(task) {
  return task?.blockers || [];
}

function mergeSubtasks(parent) {
  const seen = new Set();
  const merged = [];
  for (const subtask of parent.subtasks || []) {
    const key = String(subtask.id);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(subtask);
  }
  return merged;
}

/**
 * The week's top-level tasks, each carrying its sub-tasks.
 *
 * The task list the page holds is flat (one entry per task and per sub-task) and
 * a parent may also arrive with its own nested `subtasks`. Both are merged here,
 * by id, so a sub-task is never counted twice. Archived rows are left out of the
 * working week.
 */
export function tasksForWeek(tasks, weekInfo) {
  const all = Array.isArray(tasks) ? tasks : [];
  if (!weekInfo) return [];
  const { week, year } = weekInfo;
  const childrenByParent = new Map();
  for (const task of all) {
    if (!task.parent_task_id) continue;
    const key = String(task.parent_task_id);
    const list = childrenByParent.get(key) || [];
    list.push(task);
    childrenByParent.set(key, list);
  }

  return all
    .filter(
      (task) =>
        !task.parent_task_id &&
        sameWeek(task, week, year) &&
        task.status !== "archived",
    )
    .map((task) => {
      const extra = (childrenByParent.get(String(task.id)) || []).filter(
        (subtask) => subtask.status !== "archived",
      );
      const seen = new Set();
      const subtasks = [...mergeSubtasks(task), ...extra]
        .filter((subtask) => {
          const key = String(subtask.id);
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .sort(byCreated);
      return { ...task, subtasks };
    })
    .sort(byCreated);
}

/**
 * The selected week, counted once and the same way everywhere.
 *
 * `planned`, `completed`, `carried` and `unfinished` count top-level tasks AND
 * their sub-tasks, which is how the retro has always counted a week.
 */
export function weekStats(weekTasks) {
  let planned = 0;
  let completed = 0;
  let carried = 0;
  let blockers = 0;
  const projects = new Set();

  const count = (task) => {
    planned += 1;
    if (task.status === "completed") completed += 1;
    if (task.status === "carried_over") carried += 1;
    if (task.project_id) projects.add(String(task.project_id));
    blockers += activeBlockers(task).length;
  };

  for (const task of weekTasks || []) {
    count(task);
    for (const subtask of task.subtasks || []) count(subtask);
  }

  return {
    planned,
    completed,
    carried,
    blockers,
    unfinished: Math.max(planned - completed, 0),
    projects: projects.size,
    progress: planned > 0 ? Math.round((completed / planned) * 100) : 0,
  };
}

/**
 * Work from earlier weeks that is still open — the carry-over waiting to be
 * planned into the selected week.
 */
export function openCarryOverTasks(tasks, weekInfo) {
  return (Array.isArray(tasks) ? tasks : []).filter(
    (task) =>
      !task.parent_task_id &&
      !["completed", "archived"].includes(task.status) &&
      !sameWeek(task, weekInfo?.week, weekInfo?.year),
  );
}

/** One report type's history, newest week first. */
export function historyForType(history, type) {
  return (Array.isArray(history) ? history : [])
    .filter((report) => report.report_type === type)
    .sort(
      (left, right) =>
        Number(right.year) - Number(left.year) ||
        Number(right.week_number) - Number(left.week_number),
    );
}

/** Whether the selected week has a submitted stand-up and/or retro. */
export function reportPresence(history, weekInfo) {
  const ofWeek = (Array.isArray(history) ? history : []).filter(
    (report) =>
      Number(report.week_number) === Number(weekInfo?.week) &&
      Number(report.year) === Number(weekInfo?.year) &&
      report.status === "submitted",
  );
  return {
    standup: ofWeek.some((report) => report.report_type === "standup"),
    retro: ofWeek.some((report) => report.report_type === "retro"),
  };
}

/** The four history-wide figures, and the regularity verdict behind them. */
export function reportingFigures(history, now) {
  const totals = operationTotals(history);
  const standing = regularity(
    recentWeeks(now).map((week) => weekRecord(history, week)),
    now,
  );
  return { ...totals, standing };
}

/** The tone of a regularity verdict: regular, at risk, inactive. */
export function regularityTone(standing) {
  if (standing === "regular") return "g";
  if (standing === "at_risk") return "w";
  return "r";
}

/** The project (or category) a task belongs to, as one readable label. */
export function taskGroupLabel(task, projects) {
  if (task?.project_id) {
    const project = (projects || []).find(
      (candidate) => String(candidate.id) === String(task.project_id),
    );
    if (project?.name) return project.name;
  }
  return task?.category || "";
}

/** A due date as the workspace shows it. */
export function formatDue(date, lang = "en") {
  if (!date) return "";
  try {
    return new Date(date).toLocaleDateString(lang, {
      day: "2-digit",
      month: "short",
    });
  } catch {
    return String(date);
  }
}
