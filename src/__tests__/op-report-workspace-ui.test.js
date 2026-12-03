/**
 * @jest-environment jsdom
 *
 * The weekly workspace's two shared pieces: the header (week navigation, the
 * four history figures and the three tabs) and the task list (the same rows,
 * read-only on the stand-up and actionable on the retro).
 *
 * Translation is stubbed to the key, so the assertions are about which name
 * reaches which control rather than about English copy.
 */

import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/i18n", () => ({
  useI18n: () => ({ t: (key) => key, lang: "en" }),
}));

const StandupWorkspace = require("@/spaces/staff/core/components/op-report/StandupWorkspace").default;
const WorkspaceHeader = require("@/spaces/staff/core/components/op-report/WorkspaceHeader").default;
const WeeklyTaskList = require("@/spaces/staff/core/components/op-report/WeeklyTaskList").default;

const NOW = new Date(2026, 2, 4); // Wednesday of week 10, 2026
const CURRENT = { week: 10, year: 2026 };

const submitted = (type, week = 10, year = 2026) => ({
  id: `${type}-${week}-${year}`,
  report_type: type,
  week_number: week,
  year,
  status: "submitted",
  has_blockers: false,
});

const task = (overrides = {}) => ({
  id: 1,
  title: "Prepare the budget",
  status: "in_progress",
  priority: "high",
  category: "Finance",
  end_date: "2026-03-06",
  blockers: [],
  subtasks: [],
  ...overrides,
});

function renderHeader(overrides = {}) {
  const handlers = {
    onSelectType: jest.fn(),
    onNavigateWeek: jest.fn(),
    onGoToCurrentWeek: jest.fn(),
  };
  render(
    <WorkspaceHeader
      weekInfo={CURRENT}
      currentWeek={CURRENT}
      history={[submitted("standup"), { ...submitted("retro"), status: "draft" }]}
      now={NOW}
      reportType="standup"
      {...handlers}
      {...overrides}
    />,
  );
  return handlers;
}

describe("the weekly workspace header", () => {
  test("shows the week, the four figures and the three perspectives", () => {
    renderHeader();

    expect(screen.getByText("staff.weekly.title")).toBeTruthy();
    expect(screen.getByRole("tab", { name: /standup/ })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /retro/ })).toBeTruthy();
    expect(screen.getByRole("tab", { name: /summary/ })).toBeTruthy();

    // A draft retro is not a submitted retro.
    const standups = screen.getByText("staff.weekly.kpis.standupsShort");
    const retros = screen.getByText("staff.weekly.kpis.retrosShort");
    expect(standups.parentElement.textContent).toContain("1");
    expect(retros.parentElement.textContent).toContain("0");
    expect(screen.getByText("staff.weekly.regularity.inactive")).toBeTruthy();
  });

  test("the week arrows ask for the neighbouring week", () => {
    const handlers = renderHeader();
    fireEvent.click(screen.getByLabelText("staff.weekly.weekNavigator.previous"));
    fireEvent.click(screen.getByLabelText("staff.weekly.weekNavigator.next"));
    expect(handlers.onNavigateWeek.mock.calls).toEqual([[-1], [1]]);
  });

  test("the current week cannot be jumped to again, another week can", () => {
    const handlers = renderHeader();
    const thisWeek = screen.getByRole("button", {
      name: /staff.weekly.weekNavigator.thisWeek/,
    });
    expect(thisWeek.disabled).toBe(true);
    expect(handlers.onGoToCurrentWeek).not.toHaveBeenCalled();

    render(
      <WorkspaceHeader
        weekInfo={{ week: 8, year: 2026 }}
        currentWeek={CURRENT}
        history={[]}
        now={NOW}
        reportType="standup"
        onSelectType={jest.fn()}
        onNavigateWeek={jest.fn()}
        onGoToCurrentWeek={handlers.onGoToCurrentWeek}
      />,
    );
    const others = screen.getAllByRole("button", {
      name: /staff.weekly.weekNavigator.thisWeek/,
    });
    fireEvent.click(others[others.length - 1]);
    expect(handlers.onGoToCurrentWeek).toHaveBeenCalledTimes(1);
  });

  test("choosing a perspective reports it", () => {
    const handlers = renderHeader();
    fireEvent.click(screen.getByRole("tab", { name: /retro/ }));
    expect(handlers.onSelectType).toHaveBeenCalledWith("retro");
  });
});

describe("the stand-up workspace", () => {
  test("accepts the clock as the timestamp the page carries", () => {
    const noop = () => {};
    render(
      <StandupWorkspace
        weekInfo={CURRENT}
        existingReport={null}
        history={[]}
        tasks={[]}
        projects={[]}
        now={new Date(2026, 2, 4).getTime()}
        saving={false}
        onOpenNewStandup={noop}
        onOpenStandup={noop}
        onOpenHistoricalWeek={noop}
        onOpenTaskCreation={noop}
        onOpenTask={noop}
      />,
    );

    expect(screen.getByText("staff.weekly.standup.emptyTitle")).toBeTruthy();
    expect(screen.getByText("staff.weekly.standup.emptyBody")).toBeTruthy();
  });
});

describe("the weekly task list", () => {
  const subtask = task({
    id: 11,
    title: "Collect receipts",
    status: "completed",
    parent_task_id: 1,
  });

  function renderList(props = {}) {
    const captured = { status: null };
    const handlers = {
      onToggleTask: jest.fn(),
      onToggleSubtask: jest.fn(),
      onChangeStatus: jest.fn((changedTask, event) => {
        captured.status = event.target.value;
      }),
      onAddBlocker: jest.fn(),
      onToggleExpand: jest.fn(),
      onOpenTask: jest.fn(),
    };
    const view = render(
      <WeeklyTaskList
        tasks={[task({ subtasks: [subtask] })]}
        projects={[]}
        mode="retro"
        lang="en"
        expanded={{}}
        updatingTasks={{}}
        {...handlers}
        {...props}
      />,
    );
    return { handlers, view, captured };
  }

  test("a retro row completes, changes status and opens its sub-tasks", () => {
    const { handlers, view, captured } = renderList();

    fireEvent.click(
      screen.getByRole("button", { name: "staff.weekly.tasks.markComplete" }),
    );
    expect(handlers.onToggleTask).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
    );

    fireEvent.change(
      screen.getByRole("combobox", { name: "staff.weekly.retro.statusLabel" }),
      { target: { value: "completed" } },
    );
    expect(handlers.onChangeStatus.mock.calls[0][0].id).toBe(1);
    expect(captured.status).toBe("completed");

    expect(screen.queryByText("Collect receipts")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /1\s*\/\s*1/ }));
    expect(handlers.onToggleExpand).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
    );

    view.rerender(
      <WeeklyTaskList
        tasks={[task({ subtasks: [subtask] })]}
        projects={[]}
        mode="retro"
        lang="en"
        expanded={{ 1: true }}
        updatingTasks={{}}
        {...handlers}
      />,
    );
    expect(screen.getByText("Collect receipts")).toBeTruthy();
  });

  test("a blocker is opened from the row and a blocked task is warned about", () => {
    const { handlers } = renderList({
      tasks: [
        task({
          blockers: [{ id: 5, title: "Missing invoice", status: "active" }],
        }),
      ],
    });

    expect(screen.getByText("staff.weekly.retro.blockerPrevention")).toBeTruthy();
    fireEvent.click(screen.getByTitle("staff.weekly.tasks.manageBlockers"));
    expect(handlers.onAddBlocker).toHaveBeenCalledWith(
      expect.objectContaining({ id: 1 }),
    );
  });

  test("the stand-up list is read-only: no checkbox and no status select", () => {
    renderList({ mode: "standup" });
    expect(
      screen.queryByRole("button", { name: "staff.weekly.tasks.markComplete" }),
    ).toBeNull();
    expect(screen.queryByRole("combobox")).toBeNull();
  });
});
