/**
 * B6 — the staff Venture record views are tabs of the hub address too.
 *
 * The staff hub is the same pattern as the admin one (W3): the sent-reminders
 * log lives behind `?tab=` on `/staff/lead-manager/ventures/[id]`, and the
 * addresses it used on the way (both the pre-move one and the one it briefly
 * carried) redirect there.
 *
 * The Data bank's document types are NO LONGER a staff tab: the Data Room
 * carries the asking now (a requirement level per category, plus a link request
 * where a file is not the answer). Its retired addresses land on the record.
 */
const fs = require("node:fs");
const path = require("node:path");

const { screenRedirects, toNextPattern, addressOf, path: screenPath } = require("@/lib/routes");
const { STAFF_SCREENS } = require("@/lib/routes/screens/staff");

const read = (rel) => fs.readFileSync(path.join(process.cwd(), rel), "utf8");

const HUB = read("src/app/staff/lead-manager/ventures/[id]/page.js");
const RECORD_PREFIX = "/staff/lead-manager/ventures/[id]";

const recordViews = STAFF_SCREENS.filter((row) => row.path === RECORD_PREFIX && row.tab);
const byId = (id) => STAFF_SCREENS.find((row) => row.id === id);

describe("the staff record views", () => {
  test("each is a tab of the hub address and none is pending", () => {
    expect(recordViews.length).toBe(1);
    for (const row of recordViews) {
      expect(row.path).toBe(RECORD_PREFIX);
      expect(row.pending).toBeUndefined();
      expect(row.legacy?.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("the reminders are a view of Projects", () => {
    const emails = byId("staff.ventures.detail.emails");
    expect(emails.tab).toBe("projects");
    expect(emails.query).toBe("view=emails");
  });

  test("both the pre-move address and the carried one redirect to the tab", () => {
    const emails = byId("staff.ventures.detail.emails");
    expect(emails.legacy).toContain("/staff/ventures/[id]/emails");
    expect(emails.legacy).toContain("/staff/lead-manager/ventures/[id]/emails");
  });

  test("the retired document-types addresses land on the record itself", () => {
    const record = byId("staff.ventures.detail");
    expect(record.tab).toBeUndefined();
    expect(record.legacy).toContain("/staff/ventures/[id]/document-types");
    expect(record.legacy).toContain("/staff/lead-manager/ventures/[id]/document-types");
    expect(byId("staff.ventures.detail.document-types")).toBeUndefined();
  });
});

describe("the staff hub dispatches them", () => {
  test("the document-types tab is gone from the bar and from the page", () => {
    expect(HUB).not.toMatch(/\{ id: "document-types"/);
    expect(HUB).not.toContain('activeTab === "document-types"');
    expect(HUB).not.toContain("DocumentTypeManager");
  });

  test("the sent reminders render on view=emails", () => {
    expect(HUB).toContain('view === "emails"');
    expect(HUB).toContain('projectsView === "emails"');
    expect(HUB).toContain("ProjectReminderEmailsView");
  });

  test("the hub never links to the retired sub-addresses", () => {
    expect(HUB).not.toMatch(/\/staff\/lead-manager\/ventures\/\$\{id\}\/(emails|document-types)/);
  });
});

describe("the retired staff addresses", () => {
  const emitted = new Map(screenRedirects().map((entry) => [entry.source, entry.destination]));
  const retired = [...recordViews, byId("staff.ventures.detail")];

  test("every retired address redirects to its tab", () => {
    for (const row of retired) {
      for (const legacy of row.legacy || []) {
        expect(emitted.get(toNextPattern(legacy))).toBe(toNextPattern(addressOf(row)));
      }
    }
  });

  test("no retired address keeps its own page", () => {
    for (const row of retired) {
      for (const legacy of row.legacy || []) {
        const folder = path.join(process.cwd(), "src", "app", ...legacy.split("/").filter(Boolean));
        expect(fs.existsSync(folder)).toBe(false);
      }
    }
  });

  test("the builder keeps the view in the address", () => {
    expect(screenPath("staff.ventures.detail", { id: "VNT-1" }))
      .toBe("/staff/lead-manager/ventures/VNT-1");
    expect(screenPath("staff.ventures.detail.emails", { id: "VNT-1" }))
      .toBe("/staff/lead-manager/ventures/VNT-1?tab=projects&view=emails");
  });
});
