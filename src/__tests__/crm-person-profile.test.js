/**
 * The person pop-up (CRM Phase 3, Intern 1): the dated contexts history, the
 * form answers as "label → answer" pairs, the payments (with a deleted call),
 * the LMS journey's purchases, the readable timeline labels, and the profile
 * service's rights per block.
 */
jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn(async () => ({ rows: [] })) } }));
jest.mock("@/services/crm/peopleDirectory", () => ({
  ...jest.requireActual("@/services/crm/peopleDirectory"),
  listAllPeople: jest.fn(),
}));
jest.mock("@/models/crm/personProfile", () => ({
  selectPersonDetails: jest.fn(),
  selectSubmissionsForContact: jest.fn(),
}));
jest.mock("@/models/publicFormRuns", () => ({ getFormFieldsByFormId: jest.fn() }));
jest.mock("@/models/contactIdentity", () => ({ listContactEmails: jest.fn() }));
jest.mock("@/models/lms/registrations", () => ({ listRegistrationsForContact: jest.fn() }));
jest.mock("@/services/lms/learning", () => ({ getLearnerCourses: jest.fn(async () => []) }));
jest.mock("@/models/lms/certificates", () => ({ getCertificatesForLearner: jest.fn(async () => []) }));
jest.mock("@/services/authorization/context", () => ({ can: jest.fn() }));

const { buildContextHistory, listAllPeople } = require("@/services/crm/peopleDirectory");
const { selectPersonDetails, selectSubmissionsForContact } = require("@/models/crm/personProfile");
const { getFormFieldsByFormId } = require("@/models/publicFormRuns");
const { listContactEmails } = require("@/models/contactIdentity");
const { listRegistrationsForContact } = require("@/models/lms/registrations");
const { can } = require("@/services/authorization/context");
const { formAnswerPairs } = require("@/lib/forms/answers");
const { toPurchase, getLearnerJourney } = require("@/models/lms/journey");
const { getPersonProfile, groupFormAnswers, personIdentity } = require("@/services/crm/personProfile");
const { timelineEventLabel, CRM_LISTS_EVENT_TYPES } = require("@/lib/crm/timelineLabels");

const REGISTRATIONS = [
  { id: 1, reference: "REG-1", run_id: 4, run_name: "Bootcamp", run_found: 4, course_id: "c-1", course_title: "Launch Lab", amount: 25000, currency: "XOF", status: "paid", paid_at: "2026-09-10T10:00:00Z", created_at: "2026-09-10T09:00:00Z" },
  { id: 2, reference: "REG-2", run_id: 4, run_name: "Bootcamp", run_found: 4, course_id: "c-1", course_title: "Launch Lab", amount: 25000, currency: "XOF", status: "pending", created_at: "2026-09-09T09:00:00Z" },
  { id: 3, reference: "REG-3", run_id: 5, run_name: null, run_found: null, course_id: "c-2", course_title: "Pitch", amount: 10000, currency: "XOF", status: "refunded", paid_at: "2026-08-01T10:00:00Z", refunded_at: "2026-08-05T10:00:00Z", created_at: "2026-08-01T09:00:00Z" },
];

beforeEach(() => {
  jest.clearAllMocks();
  can.mockResolvedValue(true);
  listRegistrationsForContact.mockResolvedValue(REGISTRATIONS);
});

describe("contexts history", () => {
  test("one dated entry per context, ordered by start date", () => {
    const history = buildContextHistory([
      { cid: "A", kind: "facilitator", context_type: "program", context_id: "P2", label: "Bootcamp C2", since: "2026-11-01" },
      { cid: "A", kind: "participant", context_type: "program", context_id: "P1", label: "Bootcamp C1", since: "2026-08-01", until: "2026-10-31", status: "completed" },
      { cid: "A", kind: "learner", context_type: "course", context_id: "C1", label: "Launch Lab", since: "2026-09-15" },
      { cid: "A", kind: "participant", context_type: "program", context_id: "P1", label: "Bootcamp C1", since: "2026-08-05", until: "2026-10-31" },
    ]).A;
    expect(history.map((entry) => [entry.kind, entry.label])).toEqual([
      ["participant", "Bootcamp C1"],
      ["learner", "Launch Lab"],
      ["facilitator", "Bootcamp C2"],
    ]);
    expect(history[0].since).toBe(new Date("2026-08-01").toISOString());
    expect(history[0].until).toBe(new Date("2026-10-31").toISOString());
    expect(history[2].until).toBeNull();
  });
});

describe("form answers", () => {
  const fields = [
    { id: 26, label: "Full name", field_type: "text" },
    { id: 27, label: "Email", field_type: "email" },
    { id: 29, label: "Tracking", field_type: "hidden" },
  ];

  test("answers become label → answer pairs in the form's order; a removed field keeps its raw key", () => {
    const pairs = formAnswerPairs({ 27: "a@example.com", 26: "TEST-Aïcha", 29: "utm", 99: "An old answer", 30: "" }, fields);
    expect(pairs).toEqual([
      { key: "26", label: "Full name", value: "TEST-Aïcha", removed: false },
      { key: "27", label: "Email", value: "a@example.com", removed: false },
      { key: "99", label: "99", value: "An old answer", removed: true },
    ]);
  });

  test("lists, phone JSON and a JSON-string payload are readable", () => {
    const pairs = formAnswerPairs(JSON.stringify({ 26: ["a", "b"], 27: '{"code":"+229","number":"0000000000"}' }), fields);
    expect(pairs.map((pair) => pair.value)).toEqual(["a, b", "+229 0000000000"]);
  });

  test("submissions are grouped by call, a deleted call is flagged", () => {
    const groups = groupFormAnswers(
      [
        { id: 1, run_id: 2, run_name: "Bootcamp", run_found: 2, form_id: 6, status: "approved", submitted_at: "2026-08-02T00:00:00Z", data: { 26: "A" } },
        { id: 2, run_id: 7, run_name: null, run_found: null, form_id: null, status: "rejected", submitted_at: null, data: { 26: "B" } },
      ],
      { 6: fields },
    );
    expect(groups[0]).toMatchObject({ submissionId: 1, call: { id: 2, name: "Bootcamp", deleted: false } });
    expect(groups[0].answers).toEqual([{ key: "26", label: "Full name", value: "A", removed: false }]);
    expect(groups[1].call).toEqual({ id: 7, name: null, deleted: true });
    expect(groups[1].answers).toEqual([{ key: "26", label: "26", value: "B", removed: true }]);
  });
});

describe("payments", () => {
  test("paid, pending and refunded registrations keep amount and currency; a missing call reads as deleted", () => {
    const purchases = REGISTRATIONS.map(toPurchase);
    expect(purchases.map((purchase) => [purchase.status, purchase.amount, purchase.currency])).toEqual([
      ["paid", 25000, "XOF"], ["pending", 25000, "XOF"], ["refunded", 10000, "XOF"],
    ]);
    expect(purchases[0]).toMatchObject({ paidAt: "2026-09-10T10:00:00.000Z", course: { id: "c-1", title: "Launch Lab" }, call: { id: 4, name: "Bootcamp", deleted: false } });
    expect(purchases[1].paidAt).toBeNull();
    expect(purchases[2].call).toEqual({ id: 5, name: null, deleted: true });
  });

  test("a registration with no call has no call", () => {
    expect(toPurchase({ id: 9, run_id: null, amount: null, status: "failed" }).call).toBeNull();
  });

  test("the LMS journey now returns purchases", async () => {
    const journey = await getLearnerJourney("A");
    expect(listRegistrationsForContact).toHaveBeenCalledWith("A");
    expect(journey.purchases).toHaveLength(3);
    expect(journey.purchases[2].call.deleted).toBe(true);
  });
});

describe("timeline labels", () => {
  const t = (key) => `t:${key}`;

  test("a crm_lists event gets a label, not its raw event_type", () => {
    for (const type of CRM_LISTS_EVENT_TYPES) {
      const label = timelineEventLabel({ event_type: type, context_module: "crm_lists", description: "x" }, t);
      expect(label).toBe(`t:crm.timeline.events.${type}`);
    }
  });

  test("an unknown type is humanized, never shown raw", () => {
    expect(timelineEventLabel({ event_type: "list_follow_up_moved", context_module: "crm_lists" }, t)).toBe("List Follow Up Moved");
  });
});

describe("the profile service", () => {
  beforeEach(() => {
    selectPersonDetails.mockResolvedValue({ cid: "A", name: "TEST-Aïcha", email: "aicha@example.com", phone: "+229 00 00 00 01", role: "participant", dob: "1999-01-01", language: "fr", created_at: "2026-08-01T00:00:00Z" });
    listAllPeople.mockResolvedValue([{ cid: "A", whatsapp: { allowed: true, number: "+2290000000001" }, cameFrom: { kind: "submission", label: "Bootcamp" }, contexts: [{ kind: "participant" }] }]);
    listContactEmails.mockResolvedValue([{ email: "aicha@example.com" }, { email: "aicha.k@example.com" }]);
    selectSubmissionsForContact.mockResolvedValue([{ id: 1, run_id: 2, run_name: "Bootcamp", run_found: 2, form_id: 6, data: { 26: "TEST-Aïcha" } }]);
    getFormFieldsByFormId.mockResolvedValue({ rows: [{ id: 26, label: "Full name", field_type: "text" }] });
  });

  test("every block for a reader holding every right", async () => {
    const profile = await getPersonProfile({ cid: "S" }, "A");
    expect(profile).toMatchObject({
      cid: "A", name: "TEST-Aïcha", identity: "member", joinedAt: "2026-08-01T00:00:00.000Z",
      details: { email: "aicha@example.com", otherEmails: ["aicha.k@example.com"], dateOfBirth: "1999-01-01", language: "fr" },
      cameFrom: { kind: "submission" },
    });
    expect(profile.formAnswers[0].answers).toEqual([{ key: "26", label: "Full name", value: "TEST-Aïcha", removed: false }]);
    expect(profile.payments).toHaveLength(3);
    expect(listAllPeople).toHaveBeenCalledWith({ cids: ["A"] });
  });

  test("answers need runs.view and payments need lms.view", async () => {
    can.mockImplementation(async (_session, moduleKey) => moduleKey === "lms");
    const profile = await getPersonProfile({ cid: "S" }, "A");
    expect(profile.formAnswers).toBeNull();
    expect(selectSubmissionsForContact).not.toHaveBeenCalled();
    expect(profile.payments).toHaveLength(3);

    can.mockImplementation(async (_session, moduleKey) => moduleKey === "runs");
    const second = await getPersonProfile({ cid: "S" }, "A");
    expect(second.payments).toBeNull();
    expect(second.formAnswers).toHaveLength(1);
  });

  test("no such person → null", async () => {
    selectPersonDetails.mockResolvedValue(null);
    expect(await getPersonProfile({ cid: "S" }, "missing")).toBeNull();
  });

  test("identity is one of admin, staff or member", () => {
    expect(personIdentity("super_admin")).toBe("admin");
    expect(personIdentity("staff")).toBe("staff");
    expect(personIdentity("participant")).toBe("member");
    expect(personIdentity("founder")).toBe("member");
  });
});
