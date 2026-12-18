/**
 * CRM Phase 4 (Intern 1): the CRM home's figures, the search merged with the
 * prospecting results, and the audited People export. (The sidebar's six
 * entries are asserted in navigation.test.js.)
 */
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn(async () => ({ rows: [] })) }, initDb: jest.fn() }));
jest.mock("@/lib/api/createHandler", () => ({
  createHandler: (handlerOrOptions, maybeHandler) =>
    typeof handlerOrOptions === "function" ? handlerOrOptions : maybeHandler,
}));
jest.mock("@/services/authorization/context", () => ({ can: jest.fn() }));
jest.mock("@/models/crm/peopleDirectory", () => ({
  ...jest.requireActual("@/models/crm/peopleDirectory"),
  selectPeoplePage: jest.fn(),
}));
jest.mock("@/services/crm/peopleDirectory", () => ({
  ...jest.requireActual("@/services/crm/peopleDirectory"),
  listAllPeople: jest.fn(),
}));
jest.mock("@/models/lms/registrations", () => ({
  listRecentRegistrationsWithContext: jest.fn(),
  sumPaidRegistrationsSince: jest.fn(),
  listRegistrationsForContact: jest.fn(async () => []),
}));
jest.mock("@/services/contacts/timeline", () => ({ listRecentActivity: jest.fn() }));
jest.mock("@/models/crm/organizations", () => ({ searchCrmOrganizations: jest.fn() }));
jest.mock("@/models/crm/search", () => ({
  searchCrmPeople: jest.fn(),
  searchCrmLeads: jest.fn(),
  searchCrmOpportunities: jest.fn(),
}));
jest.mock("@/models/crm/prospectingSearch", () => ({ searchProspecting: jest.fn() }));
jest.mock("@/models/auditLog", () => ({ writeAuditLog: jest.fn(async () => true) }));
jest.mock("@/models/authorization/index", () => ({ requireAuthorization: jest.fn(async () => null) }));
jest.mock("@/server/auth/session", () => ({ getSession: jest.fn(async () => ({ cid: "staff-1", name: "TEST-Staff", role: "staff" })) }));

const { can } = require("@/services/authorization/context");
const { selectPeoplePage } = require("@/models/crm/peopleDirectory");
const { listAllPeople } = require("@/services/crm/peopleDirectory");
const { listRecentRegistrationsWithContext, sumPaidRegistrationsSince } = require("@/models/lms/registrations");
const { listRecentActivity } = require("@/services/contacts/timeline");
const { searchCrmOrganizations } = require("@/models/crm/organizations");
const { searchCrmPeople, searchCrmLeads, searchCrmOpportunities } = require("@/models/crm/search");
const { searchProspecting } = require("@/models/crm/prospectingSearch");
const { writeAuditLog } = require("@/models/auditLog");
const { getCrmOverview, overviewWindows, groupPeopleByOrigin } = require("@/services/crm/overview");
const { searchCrm } = require("@/services/crm/search");
const { columnsToAoa } = require("@/services/exports/excel");
const { exportPeople, resolveExportColumns } = require("@/services/crm/peopleExport");
const { POST: exportPOST } = require("@/app/api/crm/people/export/route");

const NOW = new Date("2026-12-18T09:00:00Z");
const session = { cid: "staff-1", role: "staff" };
const PEOPLE = [
  { cid: "a", name: "TEST-Aïcha", email: "aicha@example.com", phone: "+229 00 00 00 01", cameFrom: { kind: "submission", label: "Bootcamp", at: "2026-12-15T10:00:00Z" }, contexts: [{ kind: "participant", label: "Bootcamp C1" }], lists: [], joinedAt: "2026-12-15T10:00:00Z", whatsapp: { allowed: true, number: "+2290000000001" } },
  { cid: "b", name: "TEST-Koffi", email: "koffi@example.com", cameFrom: { kind: "submission", label: "Bootcamp" }, contexts: [], lists: [], joinedAt: "2026-12-16T10:00:00Z" },
  { cid: "c", name: "TEST-Jean", email: "jean@example.com", cameFrom: null, contexts: [], lists: [{ listName: "Sponsors 2027" }], joinedAt: "2026-12-17T10:00:00Z" },
];

beforeEach(() => {
  jest.clearAllMocks();
  can.mockResolvedValue(true);
  selectPeoplePage.mockResolvedValue({ rows: [{ cid: "x", total_count: "612" }] });
  listAllPeople.mockResolvedValue(PEOPLE);
  sumPaidRegistrationsSince.mockResolvedValue([{ currency: "XOF", count: 2, total: 50000 }, { currency: "EUR", count: 1, total: 40 }]);
  listRecentRegistrationsWithContext.mockResolvedValue([
    { id: 1, run_id: 5, run_name: null, run_found: null, course_id: "c-1", course_title: "Launch Lab", amount: 25000, currency: "XOF", status: "paid", paid_at: "2026-12-10T00:00:00Z", full_name: "TEST-Aïcha", email: "aicha@example.com", user_cid: "a" },
  ]);
  listRecentActivity.mockResolvedValue([{ id: 9, contact_cid: "a", contact_name: "TEST-Aïcha", event_type: "list_step_done" }]);
  searchCrmPeople.mockResolvedValue({ rows: [{ cid: "k", name: "TEST-Koffi" }] });
  searchCrmOrganizations.mockResolvedValue({ rows: [{ id: "org-1", name: "Orange Bénin" }] });
  searchCrmLeads.mockResolvedValue({ rows: [] });
  searchCrmOpportunities.mockResolvedValue({ rows: [] });
  searchProspecting.mockResolvedValue([]);
});

describe("the CRM home", () => {
  test("the windows are the last seven days and the calendar month", () => {
    expect(overviewWindows(NOW)).toEqual({ newSince: "2026-12-11T09:00:00.000Z", monthStart: "2026-12-01T00:00:00.000Z" });
  });

  test("figures come from the database counts: people, new this week, payments this month", async () => {
    const overview = await getCrmOverview(session, { now: NOW });
    expect(selectPeoplePage).toHaveBeenCalledWith({}, { perPage: 1, offset: 0 });
    expect(listAllPeople).toHaveBeenCalledWith({ createdSince: "2026-12-11T09:00:00.000Z" });
    expect(sumPaidRegistrationsSince).toHaveBeenCalledWith("2026-12-01T00:00:00.000Z");
    expect(overview.figures).toEqual({
      people: 612,
      newThisWeek: 3,
      paymentsThisMonth: 3,
      paidThisMonth: [{ currency: "XOF", count: 2, total: 50000 }, { currency: "EUR", count: 1, total: 40 }],
    });
    expect(overview.recentPayments[0]).toMatchObject({ person: { cid: "a", name: "TEST-Aïcha" }, call: { id: 5, deleted: true } });
    expect(overview.recentActivity).toHaveLength(1);
  });

  test("new people are grouped by where they came from, most common first", () => {
    const groups = groupPeopleByOrigin(PEOPLE);
    expect(groups.map((group) => [group.kind, group.count])).toEqual([["submission", 2], ["unknown", 1]]);
  });

  test("a block the reader has no right to is null", async () => {
    can.mockImplementation(async (_session, moduleKey) => moduleKey === "lms");
    const overview = await getCrmOverview(session, { now: NOW });
    expect(overview.figures.people).toBeNull();
    expect(overview.newPeople).toBeNull();
    expect(listAllPeople).not.toHaveBeenCalled();
    expect(overview.recentPayments).toHaveLength(1);
  });
});

describe("the CRM search", () => {
  test("works when the prospecting search returns []", async () => {
    const result = await searchCrm(session, "orange");
    expect(searchProspecting).toHaveBeenCalledWith("orange", 5);
    expect(result.groups.organizations).toEqual([{ id: "org-1", name: "Orange Bénin" }]);
    expect(result.groups.lists).toEqual([]);
    expect(result.groups.people).toHaveLength(1);
  });

  test("merges prospecting organisations (deduplicated) and lists, grouped by kind", async () => {
    searchProspecting.mockResolvedValue([
      { kind: "organisation", id: "org-1", label: "Orange Bénin", href: "/staff/crm/organizations/org-1" },
      { kind: "organisation", id: "org-2", label: "Orange Money", sublabel: "Fintech", href: "/staff/crm/organizations/org-2" },
      { kind: "list", id: "L-1", label: "Sponsors 2027", sublabel: "Launch Lab", href: "/staff/projects/p/lists/L-1" },
    ]);
    const result = await searchCrm(session, "orange");
    expect(result.groups.organizations.map((organization) => organization.id)).toEqual(["org-1", "org-2"]);
    expect(result.groups.organizations[1]).toEqual({ id: "org-2", name: "Orange Money", subtitle: "Fintech", href: "/staff/crm/organizations/org-2" });
    expect(result.groups.lists).toEqual([{ id: "L-1", name: "Sponsors 2027", subtitle: "Launch Lab", href: "/staff/projects/p/lists/L-1" }]);
  });

  test("a failing prospecting search never breaks the search", async () => {
    searchProspecting.mockRejectedValue(new Error("boom"));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const result = await searchCrm(session, "orange");
    expect(result.groups.organizations).toHaveLength(1);
    expect(result.groups.lists).toEqual([]);
    warn.mockRestore();
  });
});

describe("the People export", () => {
  test("only the requested, known columns, in order, with their labels", () => {
    const columns = resolveExportColumns([{ key: "name", label: "Nom" }, { key: "password", label: "x" }, { key: "lists", label: "Listes" }, { key: "name", label: "dup" }]);
    expect(columns.map((column) => [column.key, column.label])).toEqual([["name", "Nom"], ["lists", "Listes"]]);
    expect(columnsToAoa(columns, PEOPLE)).toEqual([
      ["Nom", "Listes"],
      ["TEST-Aïcha", ""],
      ["TEST-Koffi", ""],
      ["TEST-Jean", "Sponsors 2027"],
    ]);
    expect(columnsToAoa(columns, [])).toEqual([["Nom", "Listes"]]);
  });

  test("exports only the filtered people and writes an audit_log row", async () => {
    listAllPeople.mockResolvedValue([PEOPLE[1]]);
    const result = await exportPeople({ notSelected: true, runId: 3 }, [{ key: "name", label: "Name" }, { key: "email", label: "Contact" }], { cid: "staff-1", name: "TEST-Staff" });
    expect(listAllPeople).toHaveBeenCalledWith({ notSelected: true, runId: 3 });
    expect(result.count).toBe(1);
    expect(Buffer.isBuffer(result.body)).toBe(true);
    expect(writeAuditLog).toHaveBeenCalledWith(expect.objectContaining({
      entityType: "crm_people",
      action: "export",
      userId: "staff-1",
      metadata: expect.objectContaining({ count: 1, columns: ["name", "email"], filters: { notSelected: true, runId: 3 } }),
    }));
  });

  test("the route reads the list filters from the address and answers the file", async () => {
    listAllPeople.mockResolvedValue([PEOPLE[1]]);
    const res = await exportPOST(
      new Request("http://localhost/api/crm/people/export?notSelected=1&runId=3", {
        method: "POST",
        body: JSON.stringify({ columns: [{ key: "name", label: "Name" }] }),
      }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toContain("spreadsheetml");
    expect(res.headers.get("Content-Disposition")).toMatch(/people-\d{4}-\d{2}-\d{2}\.xlsx/);
    expect(listAllPeople).toHaveBeenCalledWith({ notSelected: true, runId: 3 });
    expect(writeAuditLog).toHaveBeenCalledTimes(1);
  });

  test("no known column → 400, nothing exported", async () => {
    const res = await exportPOST(
      new Request("http://localhost/api/crm/people/export", { method: "POST", body: JSON.stringify({ columns: [{ key: "secret" }] }) }),
      { params: Promise.resolve({}) },
    );
    expect(res.status).toBe(400);
    expect(writeAuditLog).not.toHaveBeenCalled();
  });
});
