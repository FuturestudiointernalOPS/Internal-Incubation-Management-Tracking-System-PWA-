/**
 * B6 — the staff Venture record views are tabs of the hub address too.
 *
 * The staff hub is the same pattern as the admin one (W3): the Data bank's
 * document types and the sent-reminders log live behind `?tab=` on
 * `/staff/lead-manager/ventures/[id]`, and the addresses they used on the way
 * (both the pre-move ones and the ones they briefly carried) redirect there.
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
  test("both are tabs of the hub address and none is pending", () => {
    expect(recordViews.length).toBe(2);
    for (const row of recordViews) {
      expect(row.path).toBe(RECORD_PREFIX);
      expect(row.pending).toBeUndefined();
      expect(row.legacy?.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("document types is a plain tab, the reminders are a view of Projects", () => {
    const documentTypes = byId("staff.ventures.detail.document-types");
    const emails = byId("staff.ventures.detail.emails");
    expect(documentTypes.tab).toBe("document-types");
    expect(emails.tab).toBe("projects");
    expect(emails.query).toBe("view=emails");
  });

  test("both the pre-move address and the carried one redirect to the tab", () => {
    const documentTypes = byId("staff.ventures.detail.document-types");
    const emails = byId("staff.ventures.detail.emails");
    expect(documentTypes.legacy).toContain("/staff/ventures/[id]/document-types");
    expect(documentTypes.legacy).toContain("/staff/lead-manager/ventures/[id]/document-types");
    expect(emails.legacy).toContain("/staff/ventures/[id]/emails");
    expect(emails.legacy).toContain("/staff/lead-manager/ventures/[id]/emails");
  });
});

describe("the staff hub dispatches them", () => {
  test("the document-types tab is in the bar and rendered", () => {
    expect(HUB).toMatch(/\{ id: "document-types"/);
    expect(HUB).toContain('activeTab === "document-types"');
    expect(HUB).toContain("DocumentTypeManager");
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

  test("every retired address redirects to its tab", () => {
    for (const row of recordViews) {
      for (const legacy of row.legacy || []) {
        expect(emitted.get(toNextPattern(legacy))).toBe(toNextPattern(addressOf(row)));
      }
    }
  });

  test("no retired address keeps its own page", () => {
    for (const row of recordViews) {
      for (const legacy of row.legacy || []) {
        const folder = path.join(process.cwd(), "src", "app", ...legacy.split("/").filter(Boolean));
        expect(fs.existsSync(folder)).toBe(false);
      }
    }
  });

  test("the builder keeps the view in the address", () => {
    expect(screenPath("staff.ventures.detail.document-types", { id: "VNT-1" }))
      .toBe("/staff/lead-manager/ventures/VNT-1?tab=document-types");
    expect(screenPath("staff.ventures.detail.emails", { id: "VNT-1" }))
      .toBe("/staff/lead-manager/ventures/VNT-1?tab=projects&view=emails");
  });
});
