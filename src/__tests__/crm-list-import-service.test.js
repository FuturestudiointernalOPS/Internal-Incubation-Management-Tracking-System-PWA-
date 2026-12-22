/**
 * CRM project list import service tests (no DB).
 * Covers matching, idempotency, dedupe, choice detection, preview safety, counts.
 */

jest.mock("@/models/crm/projectListsSchema", () => ({
  ensureCrmProjectListsSchema: jest.fn(async () => {}),
}));

jest.mock("@/models/crm/projectLists", () => ({
  getProjectListWithDetails: jest.fn(),
  insertProjectListFields: jest.fn(),
}));

jest.mock("@/models/crm/projectListMembers", () => ({
  findProjectListMember: jest.fn(),
  insertProjectListMember: jest.fn(),
  updateProjectListMember: jest.fn(),
  getContactEmailByCid: jest.fn(),
}));

jest.mock("@/models/crm/projectListImports", () => ({
  insertProjectListImport: jest.fn(),
  updateProjectListImport: jest.fn(),
}));

jest.mock("@/models/contactIdentity", () => {
  const actual = jest.requireActual("@/models/contactIdentity");
  return {
    ...actual,
    resolvePersonIdentity: jest.fn(),
    resolveOrCreateContactIdentity: jest.fn(),
    addContactEmail: jest.fn(),
    listContactEmails: jest.fn(),
  };
});

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: { execute: jest.fn() },
}));

const listsModel = require("@/models/crm/projectLists");
const membersModel = require("@/models/crm/projectListMembers");
const importsModel = require("@/models/crm/projectListImports");
const identity = require("@/models/contactIdentity");
const { previewImport, executeImport, detectChoiceColumns } = require("@/services/crm/listImport");

const LIST = { id: "list-1", status: "active", fields: [] };
const ACTOR = { cid: "USR_ADMIN", name: "Admin" };

function row(overrides = {}) {
  return {
    name: "Alice",
    email: "alice@example.com",
    phone: "+22901020304",
    ...overrides,
  };
}

function mapping() {
  return { name: "name", email: "email", phone: "phone" };
}

beforeEach(() => {
  jest.clearAllMocks();
  identity.resolvePersonIdentity.mockReset();
  identity.resolveOrCreateContactIdentity.mockReset();
  listsModel.getProjectListWithDetails.mockResolvedValue({ ...LIST, fields: [] });
  membersModel.findProjectListMember.mockResolvedValue(null);
  membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "old@example.com" });
  identity.listContactEmails.mockResolvedValue([]);
  identity.addContactEmail.mockResolvedValue({ ok: true });
  importsModel.insertProjectListImport.mockResolvedValue({ id: "imp-1" });
  importsModel.updateProjectListImport.mockResolvedValue({ id: "imp-1" });
  membersModel.insertProjectListMember.mockImplementation(async ({ contactCid }) => ({
    id: `m-${contactCid}`,
    contact_cid: contactCid,
  }));
});

describe("crm list import matching", () => {
  test("email match links existing contact", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["primary_email"] });
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "alice@example.com" });

    const out = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row()], mapping: mapping(), actor: ACTOR });

    expect(out.counts).toEqual({ rows_read: 1, matched: 1, created: 0, to_review: 0, skipped: 0 });
    expect(identity.addContactEmail).not.toHaveBeenCalled();
    expect(membersModel.insertProjectListMember).toHaveBeenCalledWith(expect.objectContaining({ contactCid: "C1", addedVia: "import", importId: "imp-1" }));
  });

  test("phone match with new email adds alt email", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["phone"] });
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "old@example.com" });
    identity.listContactEmails.mockResolvedValue([]);

    const out = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row({ email: "new@example.com" })], mapping: mapping(), actor: ACTOR });

    expect(out.counts.matched).toBe(1);
    expect(identity.addContactEmail).toHaveBeenCalledWith(expect.objectContaining({ contactCid: "C1", email: "new@example.com", source: "crm_list" }));
  });

  test("no match creates new member when email present", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");

    const out = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row()], mapping: mapping(), actor: ACTOR });

    expect(out.counts).toEqual({ rows_read: 1, matched: 0, created: 1, to_review: 0, skipped: 0 });
    expect(identity.resolveOrCreateContactIdentity).toHaveBeenCalledWith(expect.objectContaining({ email: "alice@example.com", role: "member" }));
  });

  test("conflict on execute flags and goes to review without adding member", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({
      status: "conflict",
      flagged: true,
      matches: [{ contact_cid: "C1" }, { contact_cid: "C2" }],
    });

    const out = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row()], mapping: mapping(), actor: ACTOR });

    expect(out.counts).toEqual({ rows_read: 1, matched: 0, created: 0, to_review: 1, skipped: 0 });
    expect(out.details[0]).toEqual(expect.objectContaining({ reason: "identityConflict", row: 2 }));
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
    expect(identity.resolvePersonIdentity).toHaveBeenCalledWith({ email: "alice@example.com", phone: "+22901020304" }, { flagConflicts: true });
  });

  test("same person twice in file is added once then skipped duplicateInFile", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");

    const out = await executeImport({
      listId: "list-1",
      sourceKind: "csv",
      sourceName: "f.csv",
      rows: [row(), row({ name: "Alice Dup" })],
      mapping: mapping(),
      actor: ACTOR,
    });

    expect(out.counts).toEqual({ rows_read: 2, matched: 0, created: 1, to_review: 0, skipped: 1 });
    expect(out.details).toEqual([expect.objectContaining({ row: 3, reason: "duplicateInFile" })]);
    expect(membersModel.insertProjectListMember).toHaveBeenCalledTimes(1);
  });

  test("no name/email/phone is skipped noIdentity", async () => {
    const out = await executeImport({
      listId: "list-1",
      sourceKind: "csv",
      sourceName: "f.csv",
      rows: [{ name: "", email: "", phone: "" }],
      mapping: mapping(),
      actor: ACTOR,
    });

    expect(out.counts).toEqual({ rows_read: 1, matched: 0, created: 0, to_review: 0, skipped: 1 });
    expect(out.details[0].reason).toBe("noIdentity");
    expect(identity.resolvePersonIdentity).not.toHaveBeenCalled();
  });

  test("no match and no email is skipped emailRequired", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });

    const out = await executeImport({
      listId: "list-1",
      sourceKind: "csv",
      sourceName: "f.csv",
      rows: [{ name: "No Email", email: "", phone: "+22999" }],
      mapping: mapping(),
      actor: ACTOR,
    });

    expect(out.counts).toEqual({ rows_read: 1, matched: 0, created: 0, to_review: 0, skipped: 1 });
    expect(out.details[0].reason).toBe("emailRequired");
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
  });
});

describe("crm list import idempotency and invariants", () => {
  test("importing same rows twice creates nothing second time (all matched existing)", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C1", sources: ["primary_email"] });
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "alice@example.com" });
    membersModel.findProjectListMember
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "m-1", contact_cid: "C1", field_values: {} });

    const first = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row()], mapping: mapping(), actor: ACTOR });
    const second = await executeImport({ listId: "list-1", sourceKind: "csv", sourceName: "f.csv", rows: [row()], mapping: mapping(), actor: ACTOR });

    expect(first.counts.created).toBe(0);
    expect(first.counts.matched).toBe(1);
    expect(second.counts).toEqual({ rows_read: 1, matched: 1, created: 0, to_review: 0, skipped: 0 });
    expect(membersModel.insertProjectListMember).toHaveBeenCalledTimes(1);
  });

  test("counts always add up to rows_read", async () => {
    identity.resolvePersonIdentity
      .mockResolvedValueOnce({ status: "matched", contact_cid: "C1", sources: ["primary_email"] })
      .mockResolvedValueOnce({ status: "new" })
      .mockResolvedValueOnce({ status: "conflict", flagged: false, matches: [] })
      .mockResolvedValueOnce({ status: "new" });
    identity.resolveOrCreateContactIdentity.mockResolvedValue("C_NEW");
    membersModel.getContactEmailByCid.mockResolvedValue({ cid: "C1", email: "a@b.com" });

    const out = await executeImport({
      listId: "list-1",
      sourceKind: "csv",
      sourceName: "f.csv",
      rows: [
        row({ email: "a@b.com" }),
        row({ email: "b@b.com", phone: "" }),
        row({ email: "c@b.com", phone: "" }),
        { name: "", email: "", phone: "" },
      ],
      mapping: mapping(),
      actor: ACTOR,
    });

    const c = out.counts;
    expect(c.matched + c.created + c.to_review + c.skipped).toBe(c.rows_read);
    expect(c.rows_read).toBe(4);
  });
});

describe("crm list import preview", () => {
  test("preview performs no writes and does not flag conflicts", async () => {
    identity.resolvePersonIdentity.mockReset();
    identity.resolvePersonIdentity.mockResolvedValue({
      status: "conflict",
      flagged: false,
      matches: [{ contact_cid: "C1" }, { contact_cid: "C2" }],
    });

    const out = await previewImport({
      listId: "list-1",
      rows: [row()],
      mapping: mapping(),
    });
    expect(out.counts.to_review).toBe(1);
    expect(identity.resolvePersonIdentity).toHaveBeenCalledWith({ email: "alice@example.com", phone: "+22901020304" }, { flagConflicts: false });
    expect(membersModel.insertProjectListMember).not.toHaveBeenCalled();
    expect(importsModel.insertProjectListImport).not.toHaveBeenCalled();
    expect(importsModel.updateProjectListImport).not.toHaveBeenCalled();
    expect(identity.addContactEmail).not.toHaveBeenCalled();
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });
});

describe("crm list import choice detection", () => {
  test("3 distinct repeated values => choice field", () => {
    const rows = [
      { Priority: "High" },
      { Priority: "Low" },
      { Priority: "High" },
      { Priority: "Medium" },
      { Priority: "Low" },
    ];
    const out = detectChoiceColumns(rows, ["Priority"]);
    expect(out).toHaveLength(1);
    expect(out[0].header).toBe("Priority");
    expect(out[0].options.sort()).toEqual(["High", "Low", "Medium"].sort());
  });

  test("mostly distinct values (names, emails) => not a choice field", () => {
    const rows = [
      { Name: "Jean", Interest: "High" },
      { Name: "Awa", Interest: "Low" },
      { Name: "Koffi", Interest: "High" },
      { Name: "Koffi", Interest: "Low" },
      { Name: "Aicha", Interest: "High" },
    ];
    const out = detectChoiceColumns(rows, ["Name", "Interest"]);
    expect(out.map((c) => c.header)).toEqual(["Interest"]);
  });

  test("40 distinct values => stays text (no choice)", () => {
    const rows = Array.from({ length: 40 }, (_, i) => ({ City: `City-${i}` }));
    const out = detectChoiceColumns(rows, ["City"]);
    expect(out).toHaveLength(0);
  });
});
