/**
 * @jest-environment jsdom
 *
 * The staff dashboard's "My programs" card: its bar is the position on the
 * program's journey, never the KPI average.
 */
import { render, screen } from "@testing-library/react";
import MyProgramsCard from "@/spaces/staff/program-manager/components/unified-dashboard/MyProgramsCard";

const renderCard = (program) =>
  render(
    <MyProgramsCard
      t={(key) => key}
      programs={[{ id: 1, name: "Cohort", status: "active", ...program }]}
      fetching={false}
      onViewAll={() => {}}
      onOpenProgram={() => {}}
    />,
  );

test("shows the journey progress under its own name", () => {
  renderCard({ completion_index: 25 });
  expect(screen.getByText("pm.journeyProgress")).toBeTruthy();
  expect(screen.getByText("25%")).toBeTruthy();
});

test("shows a dash when the progress is unknown", () => {
  renderCard({ completion_index: null });
  expect(screen.getByText("—")).toBeTruthy();
  expect(screen.queryByText("0%")).toBeNull();
});
