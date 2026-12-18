/**
 * @jest-environment jsdom
 *
 * One navigation bar on every view of a Venture (Super Admin): every destination
 * is a tab of ONE address — `/admin/ventures/[id]?tab=…` — and the active tab
 * follows the address. No view adds a path segment: the retired per-view
 * addresses are generated as redirects from the address catalogue.
 *
 * The 23 destinations are reached through SEVEN grouped entries, so a test that
 * wants them all must open the groups. That is the point of these tests: the
 * grouping changed the WAY to a view, never which views exist — nothing may
 * become unreachable behind a menu that forgets it.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";

let mockPath = "/admin/ventures/VNT-1";
let mockTab = "";
jest.mock("next/navigation", () => ({
  usePathname: () => mockPath,
  useSearchParams: () => ({ get: (key) => (key === "tab" ? mockTab : null) }),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}));
jest.mock("@/spaces/admin/components/ventures/AddLeadManagerModal", () => function AddLeadManagerModal() { return null; });

const { I18nProvider } = require("@/lib/i18n");
const { clearResponseCache } = require("@/lib/hooks/useApi");
const VentureHubNav = require("@/spaces/admin/components/ventures/VentureHubNav").default;

beforeEach(() => {
  clearResponseCache();
  mockPath = "/admin/ventures/VNT-1";
  mockTab = "";
  global.fetch = jest.fn(() =>
    Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve({ success: true, venture: { company_name: "AgroTech", venture_id: "VNT-1", business_stage: "idea", created_at: "2026-10-09T10:00:00Z" } }) }),
  );
});

const view = () => render(<I18nProvider><VentureHubNav id="VNT-1" /></I18nProvider>);
const current = () => screen.getAllByRole("link").filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.getAttribute("href"));

/** Open every group, so the whole set of destinations is in the document. */
const openEveryGroup = () => {
  for (const button of screen.getAllByRole("button", { expanded: false })) {
    if (button.getAttribute("aria-controls")?.startsWith("venture-nav-")) fireEvent.click(button);
  }
};

/** Every href the bar can reach, groups opened. */
const allHrefs = () => {
  openEveryGroup();
  return screen.getAllByRole("link").map((link) => link.getAttribute("href"));
};

test("the bar carries the Venture's name and every destination as a tab of the hub", async () => {
  view();
  expect(await screen.findByText("AgroTech")).toBeTruthy();
  const hrefs = allHrefs();
  expect(hrefs).toEqual(expect.arrayContaining([
    "/admin/ventures/VNT-1",
    "/admin/ventures/VNT-1?tab=journey",
    "/admin/ventures/VNT-1?tab=investment",
    "/admin/ventures/VNT-1?tab=reports",
    "/admin/ventures/VNT-1?tab=reporting",
    "/admin/ventures/VNT-1?tab=dataRoom",
    "/admin/ventures/VNT-1?tab=activity",
    "/admin/ventures/VNT-1?tab=profile",
    "/admin/ventures/VNT-1?tab=team",
    "/admin/ventures/VNT-1?tab=projects",
  ]));
  // The views that used to be path segments are still reachable — as tabs.
  expect(hrefs).toEqual(expect.arrayContaining([
    "/admin/ventures/VNT-1?tab=verification",
    "/admin/ventures/VNT-1?tab=document-types",
    "/admin/ventures/VNT-1?tab=tasks",
    "/admin/ventures/VNT-1?tab=sessions",
    "/admin/ventures/VNT-1?tab=investors",
    "/admin/ventures/VNT-1?tab=fundraising",
    "/admin/ventures/VNT-1?tab=analytics",
    "/admin/ventures/VNT-1?tab=coaches",
    "/admin/ventures/VNT-1?tab=feedback",
    "/admin/ventures/VNT-1?tab=knowledge",
    "/admin/ventures/VNT-1?tab=history",
    "/admin/ventures/VNT-1?tab=notes",
    "/admin/ventures/VNT-1?tab=permissions",
    "/admin/ventures/VNT-1?tab=edit",
  ]));
});

test("no destination is still written as a path segment", async () => {
  view();
  const hrefs = allHrefs();
  const segments = hrefs.filter((href) => href && href.startsWith("/admin/ventures/VNT-1/"));
  expect(segments).toEqual([]);
});

test("the way back to the list of Ventures is there, once", async () => {
  view();
  const back = await screen.findByRole("link", { name: /Back to Ventures|Retour/i });
  expect(back.getAttribute("href")).toBe("/admin/ventures");
});

test("the active tab follows ?tab= — the group says so, and so does its item", () => {
  mockTab = "journey";
  view();
  // Closed, the bar still answers "where am I?": the group carries the mark.
  const group = screen.getAllByRole("button").find((button) => button.getAttribute("aria-current") === "page");
  expect(group).toBeTruthy();
  expect(group.getAttribute("aria-controls")).toBe("venture-nav-work");
  // Opened, the view itself is the current one.
  fireEvent.click(group);
  expect(current()).toEqual(["/admin/ventures/VNT-1?tab=journey"]);
});

test("only ONE group is ever marked current", () => {
  mockTab = "document-types";
  view();
  const marked = screen.getAllByRole("button").filter((button) => button.getAttribute("aria-current") === "page");
  expect(marked).toHaveLength(1);
});

test("a group opens and closes, and Escape closes it", () => {
  view();
  const group = screen
    .getAllByRole("button")
    .find((button) => button.getAttribute("aria-controls")?.startsWith("venture-nav-"));
  fireEvent.click(group);
  expect(group.getAttribute("aria-expanded")).toBe("true");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(group.getAttribute("aria-expanded")).toBe("false");
});

test("without ?tab= the Dashboard tab is the current one", () => {
  view();
  expect(current()).toEqual(["/admin/ventures/VNT-1"]);
});

test("the Project button is current on ?tab=projects, and lights no group", () => {
  mockTab = "projects";
  view();
  expect(current()).toEqual(["/admin/ventures/VNT-1?tab=projects"]);
  const marked = screen.getAllByRole("button").filter((button) => button.getAttribute("aria-current") === "page");
  expect(marked).toHaveLength(0);
});

test("the retired record views are gone from the page tree — a tab replaced each", () => {
  const root = path.join(process.cwd(), "src/app/admin/ventures/[id]");
  expect(fs.readFileSync(path.join(root, "layout.js"), "utf8")).toContain("<VentureHubNav id={id} />");
  const folders = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory());
  expect(folders.map((entry) => entry.name)).toEqual([]);
});
