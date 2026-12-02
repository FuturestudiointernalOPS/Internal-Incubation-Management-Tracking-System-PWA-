/**
 * @jest-environment jsdom
 *
 * The new-task form has two presentations: inline on the shared board, and a
 * popup in the weekly workspace. The popup must not also render the inline
 * trigger, and the board must keep it.
 */

import { render, screen } from "@testing-library/react";

const NewTaskForm = require("@/components/shared/tasks/manager/NewTaskForm").default;

const emptyForm = {
  name: "",
  description: "",
  project_id: "",
  category: "",
  assigned_to: "",
  priority: "medium",
  start_date: "",
  due_date: "",
  start_time: "",
  due_time: "",
  link: "",
};

const projectPicker = {
  projectDropdownRef: { current: null },
  projectSearch: "",
  setProjectSearch: jest.fn(),
  showProjectDropdown: false,
  setShowProjectDropdown: jest.fn(),
  filteredProjects: [],
  selectedProject: null,
};

function renderForm(overrides = {}) {
  return render(
    <NewTaskForm
      form={emptyForm}
      setForm={jest.fn()}
      showTaskForm={false}
      openTaskForm={jest.fn()}
      handleCloseForm={jest.fn()}
      handleAddTask={jest.fn()}
      creating={false}
      addedCount={0}
      pendingParentTaskId={null}
      taskFile={null}
      setTaskFile={jest.fn()}
      availableCategories={[]}
      projectMembers={[]}
      mode="standup"
      readOnly={false}
      t={(key) => key}
      projectPicker={projectPicker}
      {...overrides}
    />,
  );
}

describe("the new-task form presentation", () => {
  test("opens as a dialog in the weekly workspace", () => {
    renderForm({ showTaskForm: true, asModal: true });
    expect(screen.getByRole("dialog", { name: "New Task" })).toBeTruthy();
  });

  test("has no inline trigger when it is a popup", () => {
    renderForm({ showTaskForm: false, asModal: true });
    expect(screen.queryByRole("button", { name: /New Task/ })).toBeNull();
  });

  test("keeps the inline trigger on the shared board", () => {
    renderForm({ showTaskForm: false, asModal: false });
    expect(screen.getByRole("button", { name: /New Task/ })).toBeTruthy();
  });
});
