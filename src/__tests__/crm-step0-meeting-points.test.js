/**
 * CRM rebuild, Step 0 — the shared audit writer and the meeting-point
 * placeholders the two intern workstreams meet through.
 *
 * - writeAuditLog: one audit_log insert, reused from taskAuditLogStore, that
 *   refuses half-empty rows.
 * - getListSummariesForContacts / searchProspecting: the placeholders return
 *   the "nothing yet" values every caller must handle ({} and []).
 *
 * When Intern 2 fills the meeting points, the placeholder assertions below are
 * replaced by contract-shape tests (see the intern guide, section 4.2).
 */

jest.mock("@/models/taskAuditLogStore", () => ({
  insertAuditLogRow: jest.fn(async () => ({ rows: [], rowsAffected: 1 })),
}));

const { insertAuditLogRow } = require("@/models/taskAuditLogStore");
const { writeAuditLog, AUDIT_ACTIONS } = require("@/models/auditLog");
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn(async () => ({ rows: [] })) } }));
jest.mock("@/models/crm/projectListsSchema", () => ({ ensureCrmProjectListsSchema: jest.fn(async () => {}) }));

const { getListSummariesForContacts, LIST_STEP_STATUSES } = require("@/models/crm/projectListSummary");
const { searchProspecting, PROSPECTING_RESULT_KINDS } = require("@/models/crm/prospectingSearch");

describe("writeAuditLog", () => {
  beforeEach(() => insertAuditLogRow.mockClear());

  test("writes one row through the existing insert, in its argument order", async () => {
    await writeAuditLog({
      entityType: "form_run",
      entityId: 12,
      action: "archive",
      userId: "CID-1",
      userName: "Kofi",
      details: "TEST-Call Archive",
      metadata: { reason: "has applicants" },
    });

    expect(insertAuditLogRow).toHaveBeenCalledTimes(1);
    expect(insertAuditLogRow).toHaveBeenCalledWith(
      "form_run",
      "12",
      "CID-1",
      "Kofi",
      "archive",
      "TEST-Call Archive",
      JSON.stringify({ reason: "has applicants" }),
    );
  });

  test("defaults the optional fields", async () => {
    await writeAuditLog({ entityType: "crm_list", entityId: "uuid-1", action: "export", userId: "CID-2" });
    expect(insertAuditLogRow).toHaveBeenCalledWith("crm_list", "uuid-1", "CID-2", "", "export", null, null);
  });

  test.each(["entityType", "entityId", "action", "userId"])("refuses a row without %s", async missing => {
    const row = { entityType: "form", entityId: "1", action: "delete", userId: "CID-1" };
    delete row[missing];
    await expect(writeAuditLog(row)).rejects.toThrow(missing);
    expect(insertAuditLogRow).not.toHaveBeenCalled();
  });

  test("lists the actions the CRM rebuild records", () => {
    expect(AUDIT_ACTIONS).toEqual(["archive", "restore", "delete", "export"]);
  });
});

describe("meeting point 2 — getListSummariesForContacts (placeholder)", () => {
  test("returns an empty map: nobody is on a list yet", async () => {
    await expect(getListSummariesForContacts(["CID-1", "CID-2"])).resolves.toEqual({});
    await expect(getListSummariesForContacts()).resolves.toEqual({});
  });

  test("declares the step statuses of the contract", () => {
    expect(LIST_STEP_STATUSES).toEqual(["todo", "done", "no_answer", "declined"]);
  });
});

describe("meeting point 4 — searchProspecting (placeholder)", () => {
  test("returns no results yet", async () => {
    await expect(searchProspecting("orange", 5)).resolves.toEqual([]);
  });

  test("declares the result kinds of the contract", () => {
    expect(PROSPECTING_RESULT_KINDS).toEqual(["organisation", "list"]);
  });
});
