/**
 * CRM rebuild — Intern 1, Phase 2: the central People list.
 *
 * "Came from" is the earliest origin, the "not selected" filter is a rejected
 * submission, Add contact never creates a person twice, and the list works
 * while nobody is on a contact list yet. Models are mocked (no database),
 * except the People SQL builder whose statement is checked.
 */
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn(async () => ({ rows: [] })) } }));
jest.mock("@/models/crm/contactOrigins", () => ({ getOriginCandidatesForContacts: jest.fn(async () => []) }));
jest.mock("@/models/authorization/contactContexts", () => ({ getContextHistoryRowsForContacts: jest.fn(async () => []) }));
jest.mock("@/models/crm/projectListSummary", () => ({ getListSummariesForContacts: jest.fn(async () => ({})) }));
jest.mock("@/services/contacts/whatsappStatus", () => ({ attachWhatsappStatus: jest.fn(async (rows) => rows) }));
jest.mock("@/models/contactIdentity", () => ({
  resolvePersonIdentity: jest.fn(),
  resolveOrCreateContactIdentity: jest.fn(async () => "USR_NEW"),
  addContactEmail: jest.fn(async () => ({ ok: true, id: 1 })),
  fillContactPhones: jest.fn(),
  normalizeEmail: (email) => String(email || "").trim().toLowerCase(),
}));
jest.mock("@/models/contacts/contactStore", () => ({ getContactByCid: jest.fn(async () => ({ rows: [{ name: "TEST-Koffi" }] })) }));
jest.mock("@/services/contacts/timeline", () => ({ addContactTimelineEvent: jest.fn() }));

const db = require("@/lib/db").default;
const identity = require("@/models/contactIdentity");
const { addContactTimelineEvent } = require("@/services/contacts/timeline");
const { getOriginCandidatesForContacts } = require("@/models/crm/contactOrigins");
const { getListSummariesForContacts } = require("@/models/crm/projectListSummary");
const { selectPeoplePage } = require("@/models/crm/peopleDirectory");
const { pickEarliestOrigin, buildContextHistory, listPeople } = require("@/services/crm/peopleDirectory");
const { parsePeopleFilters, conditionsFromFilters, filtersFromConditions, isNextActionDue } = require("@/lib/crm/peopleFilters");
const { addPerson } = require("@/services/crm/addPerson");

beforeEach(() => jest.clearAllMocks());

describe("came from", () => {
  test("is the EARLIEST origin: a July invitation beats an August submission", () => {
    const origin = pickEarliestOrigin([
      { cid: "C1", kind: "submission", label: "TEST-Call Bootcamp", at: "2026-08-10T09:00:00Z", ref_id: "5" },
      { cid: "C1", kind: "invitation", label: "TEST-Call Bootcamp", at: "2026-07-02T09:00:00Z", ref_id: "5" },
    ]);
    expect(origin).toEqual({ kind: "invitation", label: "TEST-Call Bootcamp", at: "2026-07-02T09:00:00.000Z", refId: "5" });
  });

  test("is null, not an error, for a person with no origin", () => {
    expect(pickEarliestOrigin([])).toBeNull();
    expect(pickEarliestOrigin(undefined)).toBeNull();
    expect(pickEarliestOrigin([{ kind: "payment", at: null }])).toBeNull();
  });
});

describe("the not-selected filter", () => {
  test("keeps only people whose submission to that call was rejected", async () => {
    await selectPeoplePage(parsePeopleFilters({ runId: "12", notSelected: "1" }), { perPage: 25, offset: 0 });
    const { sql, args } = db.execute.mock.calls[0][0];
    expect(sql).toMatch(/EXISTS \(SELECT 1 FROM platform_form_submissions s WHERE s\.submitter_id = c\.cid AND s\.run_id = \? AND s\.status = 'rejected'\)/);
    expect(args).toEqual([12, 25, 0]);
  });

  test("never lists a deleted contact", async () => {
    await selectPeoplePage({}, { perPage: 25, offset: 0 });
    expect(db.execute.mock.calls[0][0].sql).toMatch(/COALESCE\(c\.deleted, 0\) = 0 AND c\.deleted_at IS NULL/);
  });
});

describe("saved views are segments", () => {
  test("filters become conditions and come back unchanged", () => {
    const filters = { runId: 12, notSelected: true, context: "participant" };
    const conditions = conditionsFromFilters(filters);
    expect(conditions).toContainEqual({ field: "runId", operator: "equals", value: 12 });
    expect(filtersFromConditions(conditions)).toEqual(filters);
  });

  test("next contact due this week includes overdue and today, not later", () => {
    const now = new Date("2026-12-14T10:00:00");
    expect(isNextActionDue("2026-12-10", "week", now)).toBe(true);
    expect(isNextActionDue("2026-12-21", "week", now)).toBe(true);
    expect(isNextActionDue("2026-12-23", "week", now)).toBe(false);
  });
});

describe("Add contact", () => {
  const input = { name: "TEST-Koffi", email: "koffi@example.com", phone: "+229 00 00 11 22" };

  test("same email → the existing person, nothing created", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C-KOFFI", sources: ["primary_email"] });
    await expect(addPerson(input)).resolves.toEqual({ status: "exists", cid: "C-KOFFI" });
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });

  test("same phone → asks first, then adds the email as an alternative", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "matched", contact_cid: "C-KOFFI", sources: ["phone"] });
    const other = { ...input, email: "koffi.new@example.com" };
    await expect(addPerson(other)).resolves.toEqual({ status: "phone_match", cid: "C-KOFFI", name: "TEST-Koffi" });
    expect(identity.addContactEmail).not.toHaveBeenCalled();

    await expect(addPerson(other, { actorCid: "C-STAFF", confirmLinkTo: "C-KOFFI" })).resolves.toEqual({ status: "linked", cid: "C-KOFFI" });
    expect(identity.addContactEmail).toHaveBeenCalledWith(expect.objectContaining({ contactCid: "C-KOFFI", email: "koffi.new@example.com" }));
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });

  test("neither → a new MEMBER, with what the form said on the timeline", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "new" });
    await expect(addPerson({ ...input, organisation: "TEST-Orange" }, { actorCid: "C-STAFF" })).resolves.toEqual({ status: "created", cid: "USR_NEW" });
    expect(identity.resolveOrCreateContactIdentity).toHaveBeenCalledWith(expect.objectContaining({ role: "member" }));
    expect(addContactTimelineEvent).toHaveBeenCalledWith(expect.objectContaining({
      cid: "USR_NEW", eventType: "person_added", metadata: expect.objectContaining({ organisation: "TEST-Orange" }),
    }));
  });

  test("a conflict creates nothing", async () => {
    identity.resolvePersonIdentity.mockResolvedValue({ status: "conflict", matches: [{ contact_cid: "A" }, { contact_cid: "B" }] });
    await expect(addPerson(input)).resolves.toEqual({ status: "conflict", matches: ["A", "B"] });
    expect(identity.resolveOrCreateContactIdentity).not.toHaveBeenCalled();
  });

  test("a missing email is refused", async () => {
    await expect(addPerson({ name: "TEST-Nobody" })).resolves.toEqual({ status: "invalid", error: "crm.people.addPerson.emailRequired" });
  });
});

describe("the People list", () => {
  test("works while nobody is on a contact list ({} from meeting point 2)", async () => {
    db.execute.mockResolvedValueOnce({
      rows: [{ cid: "C1", name: "TEST-Aicha", email: "aicha@example.com", created_at: "2026-08-01T00:00:00Z", total_count: "1" }],
    });
    getOriginCandidatesForContacts.mockResolvedValue([{ cid: "C1", kind: "submission", label: "TEST-Call", at: "2026-08-02T00:00:00Z" }]);
    getListSummariesForContacts.mockResolvedValue({});

    const result = await listPeople({}, { page: 1, perPage: 25 });
    expect(result.total).toBe(1);
    expect(result.people[0]).toMatchObject({ cid: "C1", lists: [], cameFrom: { kind: "submission", label: "TEST-Call" } });
  });
});

describe("contexts history", () => {
  test("one dated entry per context, ordered by start date, duplicates merged", () => {
    const history = buildContextHistory([
      { cid: "C1", kind: "facilitator", context_type: "program", context_id: "P2", label: "Bootcamp C2", since: "2026-11-01" },
      { cid: "C1", kind: "participant", context_type: "program", context_id: "P1", label: "Bootcamp C1", since: "2026-08-01", until: "2026-10-30", status: "completed" },
      { cid: "C1", kind: "learner", context_type: "course", context_id: "L1", label: "Launch Lab", since: "2026-09-15" },
      { cid: "C1", kind: "facilitator", context_type: "program", context_id: "P2", label: null, since: "2026-11-05", until: null },
    ]);
    expect(history.C1.map((entry) => entry.kind)).toEqual(["participant", "learner", "facilitator"]);
    expect(history.C1[2]).toMatchObject({ label: "Bootcamp C2", since: "2026-11-01T00:00:00.000Z", until: null });
  });
});
