import {
  formatWeekRange,
  historyForType,
  openCarryOverTasks,
  reportPresence,
  reportingFigures,
  requestState,
  tasksForWeek,
  weekRange,
  weekStart,
  weekStats,
} from "@/spaces/staff/core/components/op-report/weeklyModel";
import { recentWeeks } from "@/components/shared/dashboardModel";

const task = (overrides = {}) => ({
  id: 1,
  title: "Task",
  status: "in_progress",
  created_week: 10,
  created_year: 2026,
  created_at: "2026-03-02T09:00:00.000Z",
  blockers: [],
  subtasks: [],
  ...overrides,
});

describe("the weekly workspace model", () => {
  test("a week starts on its Monday", () => {
    const first = weekStart(1, 2026);
    expect(first.getDay()).toBe(1);
    expect([first.getFullYear(), first.getMonth() + 1, first.getDate()]).toEqual([
      2025, 12, 29,
    ]);

    const late = weekStart(49, 2025);
    expect([late.getFullYear(), late.getMonth() + 1, late.getDate()]).toEqual([
      2025, 12, 1,
    ]);

    const range = weekRange(49, 2025);
    expect([
      range.end.getFullYear(),
      range.end.getMonth() + 1,
      range.end.getDate(),
    ]).toEqual([2025, 12, 7]);
  });

  test("the week range is readable and locale-aware", () => {
    const range = formatWeekRange(49, 2025, "en");
    expect(range).toContain("Dec");
    expect(range).toContain("1");
    expect(range).toContain("7");
  });

  test("a request state distinguishes submitted, draft and nothing", () => {
    expect(requestState({ status: "submitted" })).toBe("submitted");
    expect(requestState({ status: "draft" })).toBe("draft");
    expect(requestState(null)).toBe("none");
    expect(requestState({ status: "unknown" })).toBe("none");
  });

  test("a week's tasks merge nested and flat sub-tasks once", () => {
    const week = { week: 10, year: 2026 };
    const tasks = [
      task({
        id: 1,
        subtasks: [task({ id: 11, parent_task_id: 1, created_at: "2026-03-02T10:00:00.000Z" })],
      }),
      task({
        id: 12,
        parent_task_id: 1,
        created_at: "2026-03-02T11:00:00.000Z",
      }),
      // the same nested sub-task arriving again in the flat list
      task({
        id: 11,
        parent_task_id: 1,
        created_at: "2026-03-02T10:00:00.000Z",
      }),
      task({ id: 2, status: "archived" }),
      task({ id: 3, created_week: 9 }),
    ];

    const result = tasksForWeek(tasks, week);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(1);
    expect(result[0].subtasks.map((subtask) => subtask.id)).toEqual([11, 12]);
  });

  test("a week is counted once, sub-tasks included", () => {
    const parent = task({
      id: 1,
      status: "completed",
      project_id: 7,
      blockers: [{ status: "Active" }],
      subtasks: [
        task({ id: 11, parent_task_id: 1, status: "completed", project_id: 7 }),
        task({ id: 12, parent_task_id: 1, status: "in_progress", project_id: 8 }),
      ],
    });
    const carried = task({ id: 2, status: "carried_over", project_id: 8 });

    expect(weekStats([parent, carried])).toEqual({
      planned: 4,
      completed: 2,
      carried: 1,
      blockers: 1,
      unfinished: 2,
      projects: 2,
      progress: 50,
    });
  });

  test("no tasks means no progress rather than a division by zero", () => {
    expect(weekStats([])).toEqual({
      planned: 0,
      completed: 0,
      carried: 0,
      blockers: 0,
      unfinished: 0,
      projects: 0,
      progress: 0,
    });
  });

  test("open work from earlier weeks is the carry-over waiting to be planned", () => {
    const carry = openCarryOverTasks(
      [
        task({ id: 1, created_week: 9 }),
        task({ id: 2, created_week: 10 }),
        task({ id: 3, created_week: 9, status: "completed" }),
        task({ id: 4, created_week: 9, status: "archived" }),
        task({ id: 5, created_week: 9, parent_task_id: 1 }),
      ],
      { week: 10, year: 2026 },
    );
    expect(carry.map((entry) => entry.id)).toEqual([1]);
  });

  test("history keeps one type, newest week first", () => {
    const history = [
      { id: 1, report_type: "standup", week_number: 8, year: 2026 },
      { id: 2, report_type: "retro", week_number: 9, year: 2026 },
      { id: 3, report_type: "standup", week_number: 9, year: 2026 },
      { id: 4, report_type: "standup", week_number: 50, year: 2025 },
    ];
    expect(historyForType(history, "standup").map((report) => report.id)).toEqual([
      3, 1, 4,
    ]);
  });

  test("only submitted reports count as presence for a week", () => {
    const history = [
      { report_type: "standup", week_number: 10, year: 2026, status: "submitted" },
      { report_type: "retro", week_number: 10, year: 2026, status: "draft" },
    ];
    expect(reportPresence(history, { week: 10, year: 2026 })).toEqual({
      standup: true,
      retro: false,
    });
  });

  test("the history-wide figures ignore drafts and read regularity", () => {
    const now = new Date(2026, 2, 4); // Wednesday
    const weeks = recentWeeks(now);
    const history = [];
    for (const week of weeks) {
      history.push({
        id: `standup-${week.week}`,
        report_type: "standup",
        week_number: week.week,
        year: week.year,
        status: "submitted",
        has_blockers: true,
      });
      history.push({
        id: `retro-${week.week}`,
        report_type: "retro",
        week_number: week.week,
        year: week.year,
        status: "submitted",
      });
    }
    history.push({
      id: "draft",
      report_type: "standup",
      week_number: weeks[0].week,
      year: weeks[0].year,
      status: "draft",
    });

    const figures = reportingFigures(history, now);
    expect(figures.standups).toBe(weeks.length);
    expect(figures.retros).toBe(weeks.length);
    expect(figures.blockers).toBe(weeks.length);
    expect(figures.standing).toBe("regular");
  });
});
