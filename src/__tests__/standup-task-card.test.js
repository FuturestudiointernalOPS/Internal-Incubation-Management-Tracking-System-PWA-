/**
 * @jest-environment jsdom
 *
 * The stand-up's task card: one calm line, the rest behind a click or a menu.
 * Translation is stubbed to the key, so the assertions are about which control
 * does what rather than about English copy.
 */

import { fireEvent, render, screen } from "@testing-library/react";

import StandupTaskCard from "@/components/shared/tasks/manager/StandupTaskCard";

const baseTask = {
  id: 5,
  title: "Prepare the budget",
  status: "in_progress",
  priority: "critical",
  category: "Finance",
  end_date: "2026-03-06",
  description: "For the board meeting",
  blockers: [{ id: 1, status: "active" }],
  subtasks: [
    { id: 6, title: "Collect receipts", status: "completed" },
    { id: 7, title: "Send to finance", status: "pending" },
  ],
  resources: [],
  commentCount: 2,
};

function renderCard(overrides = {}, taskOverrides = {}) {
  const props = {
    task: { ...baseTask, ...taskOverrides },
    number: 1,
    readOnly: false,
    projects: [],
    updateStatus: jest.fn().mockResolvedValue({}),
    moveTask: jest.fn(),
    openSubTask: jest.fn(),
    toggleComments: jest.fn(),
    setAddResourceTaskId: jest.fn(),
    setBlockerModal: jest.fn(),
    setEditTaskModal: jest.fn(),
    setEditForm: jest.fn(),
    setConfirmAction: jest.fn(),
    notify: jest.fn(),
    t: (key) => key,
    ...overrides,
  };
  render(<StandupTaskCard {...props} />);
  return props;
}

describe("the stand-up task card", () => {
  test("keeps the line light: title and small facts, details hidden", () => {
    renderCard();

    expect(screen.getByText("Prepare the budget")).toBeTruthy();
    expect(screen.getByText("Finance")).toBeTruthy();
    expect(screen.getByText("staff.weekly.card.subtasksCount")).toBeTruthy();
    expect(screen.getByText("staff.weekly.card.blockersCount")).toBeTruthy();
    // Nothing of the detail is on screen until the card is opened.
    expect(screen.queryByText("For the board meeting")).toBeNull();
    expect(screen.queryByText("Collect receipts")).toBeNull();
  });

  test("a click opens the description, the sub-tasks and the add buttons", () => {
    const props = renderCard();

    fireEvent.click(screen.getByText("Prepare the budget"));

    expect(screen.getByText("For the board meeting")).toBeTruthy();
    expect(screen.getByText("Collect receipts")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /staff\.weekly\.card\.subtask$/ }));
    expect(props.openSubTask).toHaveBeenCalledWith(5, undefined, "Finance", "Prepare the budget");
    fireEvent.click(screen.getByRole("button", { name: "staff.weekly.card.blockers" }));
    expect(props.setBlockerModal).toHaveBeenCalledWith({ taskId: 5, taskTitle: "Prepare the budget" });
  });

  test("the check completes the task without opening the card", () => {
    const props = renderCard();

    fireEvent.click(screen.getByRole("button", { name: "staff.weekly.tasks.markComplete" }));

    expect(props.updateStatus).toHaveBeenCalledWith(5, "completed");
    expect(screen.queryByText("For the board meeting")).toBeNull();
  });

  test("the more menu holds edit, duplicate, move, archive and delete", () => {
    const props = renderCard();

    fireEvent.click(screen.getByRole("button", { name: "staff.weekly.card.more" }));
    expect(screen.getAllByRole("menuitem").length).toBe(6);

    fireEvent.click(screen.getByRole("menuitem", { name: /staff\.weekly\.card\.moveUp/ }));
    expect(props.moveTask).toHaveBeenCalledWith(5, "up");
    // Choosing an item closes the menu.
    expect(screen.queryByRole("menu")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "staff.weekly.card.more" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /staff\.weekly\.card\.archive/ }));
    expect(props.setConfirmAction).toHaveBeenCalledTimes(1);
  });

  test("a read-only week has no menu, no status change and no add buttons", () => {
    renderCard({ readOnly: true });

    expect(screen.queryByRole("button", { name: "staff.weekly.card.more" })).toBeNull();
    expect(screen.getByRole("combobox").disabled).toBe(true);
    fireEvent.click(screen.getByText("Prepare the budget"));
    expect(screen.queryByRole("button", { name: /staff\.weekly\.card\.subtask$/ })).toBeNull();
    expect(screen.getByRole("button", { name: /staff\.weekly\.card\.comments/ })).toBeTruthy();
  });
});
