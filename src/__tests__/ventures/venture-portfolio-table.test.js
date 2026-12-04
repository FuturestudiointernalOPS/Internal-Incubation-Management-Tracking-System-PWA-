/**
 * @jest-environment jsdom
 */
/* The Venture Manager's "My Ventures" table: the admin list's columns, and a
   dash — not a claim — where a figure was not read. Translation is stubbed to
   the key. */
import { fireEvent, render, screen } from "@testing-library/react";

jest.mock("@/lib/i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));

const VenturePortfolioTable = require("@/components/shared/ventures/VenturePortfolioTable").default;

const rows = [
  { venture_id: "VNT-1", company_name: "AgroTech", industry: "Agritech", business_stage: "idea", status: "active",
    readiness_percent: 0, is_ready: false, founder_count: "1", member_count: "0", created_at: "2026-10-09" },
  { venture_id: "VNT-2", name: "Acume", business_stage: "idea", status: "active", readiness_known: false },
];

test("shows the admin list's columns and one row per Venture", () => {
  render(<VenturePortfolioTable ventures={rows} onOpen={() => {}} />);
  for (const key of ["venture", "industry", "stage", "status", "readiness", "members", "created"]) {
    expect(screen.getByText(`vadmin.list.${key}`)).toBeTruthy();
  }
  expect(screen.getByText("AgroTech")).toBeTruthy();
  expect(screen.getByText("Agritech")).toBeTruthy();
  expect(screen.getByText("vadmin.list.notReady · 0%")).toBeTruthy();
});

test("a Venture whose readiness was not read shows a dash, not 'no required documents'", () => {
  render(<VenturePortfolioTable ventures={[rows[1]]} onOpen={() => {}} />);
  expect(screen.queryByText("vadmin.list.readinessUndefined")).toBeNull();
  expect(screen.getAllByText("—").length).toBeGreaterThan(0);
});

test("a row opens its Venture", () => {
  const onOpen = jest.fn();
  render(<VenturePortfolioTable ventures={rows} onOpen={onOpen} />);
  fireEvent.click(screen.getByText("AgroTech"));
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ venture_id: "VNT-1" }));
});
