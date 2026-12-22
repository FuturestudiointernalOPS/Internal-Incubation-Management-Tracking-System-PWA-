/** @jest-environment node */

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: { execute: jest.fn() },
}));

jest.mock("@/models/crm/projectListsSchema", () => ({
  ensureCrmProjectListsSchema: jest.fn(async () => {}),
}));

jest.mock("@/models/crm/listTimeline", () => ({
  insertListTimelineEvent: jest.fn(async () => ({ rows: [{ id: 1 }] })),
}));

jest.mock("@/models/crm/projectLists", () => ({
  getProjectListWithDetails: jest.fn(),
}));

jest.mock("@/models/crm/projectListMembers", () => ({
  getProjectListMemberById: jest.fn(),
  insertProjectListMember: jest.fn(),
  findProjectListMember: jest.fn(),
  updateProjectListMember: jest.fn(),
  setProjectListMemberStatus: jest.fn(),
  getContactEmailByCid: jest.fn(),
}));

jest.mock("@/models/crm/listMemberSteps", () => ({
  listMemberSteps: jest.fn(),
  getMemberStepById: jest.fn(),
  countMemberSteps: jest.fn(),
  insertMemberStep: jest.fn(),
  copyTemplateStepsForMemberRows: jest.fn(),
  updateMemberStep: jest.fn(),
  reorderMemberStepPositions: jest.fn(),
}));

const db = require("@/lib/db").default;
const { insertListTimelineEvent } = require("@/models/crm/listTimeline");
const { getProjectListWithDetails } = require("@/models/crm/projectLists");
const { getProjectListMemberById, insertProjectListMember } = require("@/models/crm/projectListMembers");
const stepsModel = require("@/models/crm/listMemberSteps");
const { getListSummariesForContacts } = require("@/models/crm/projectListSummary");
const { addStep, updateStep, moveStep, deriveStepSummary, copyTemplateStepsForMember } = require("@/services/crm/listMemberSteps");
const { createMemberWithSteps } = require("@/services/crm/projectListMembers");

const LIST = { id: "list-1", project_id: "proj-1", name: "Sponsors", status: "active", steps: [
  { position: 1, title: "First contact", kind: "contact", description: null },
  { position: 2, title: "Meeting", kind: "meeting", description: null },
] };
const MEMBER = { id: "m-1", list_id: "list-1", contact_cid: "C1", status: "active" };

beforeEach(() => {
  jest.clearAllMocks();
  getProjectListWithDetails.mockResolvedValue(LIST);
  getProjectListMemberById.mockResolvedValue(MEMBER);
  stepsModel.countMemberSteps.mockResolvedValue(0);
  stepsModel.listMemberSteps.mockResolvedValue([]);
  stepsModel.getMemberStepById.mockResolvedValue(null);
  stepsModel.insertMemberStep.mockImplementation(async (p) => ({ id: "s-new", ...p }));
  stepsModel.copyTemplateStepsForMemberRows.mockResolvedValue();
  stepsModel.updateMemberStep.mockImplementation(async (id, patch) => ({ id, member_id: "m-1", position: 1, title: "Meeting", kind: "meeting", status: "todo", response: null, meeting_note: null, due_at: null, updated_at: "2026-01-01T00:00:00Z", ...patch }));
  stepsModel.reorderMemberStepPositions.mockResolvedValue();
  insertProjectListMember.mockResolvedValue({ id: "m-1", ...MEMBER });
});

describe("1. template copy on member add", () => {
  test("copies template steps in order for new member", async () => {
    const out = await copyTemplateStepsForMember({ listId: "list-1", memberId: "m-1" });
    expect(out).toEqual({ ok: true, created: 2 });
    expect(stepsModel.copyTemplateStepsForMemberRows).toHaveBeenCalledWith("m-1", LIST.steps);
  });

  test("does not copy when member already has steps (re-activated keeps steps)", async () => {
    stepsModel.countMemberSteps.mockResolvedValue(2);
    const out = await copyTemplateStepsForMember({ listId: "list-1", memberId: "m-1" });
    expect(out).toEqual({ ok: true, created: 0 });
    expect(stepsModel.copyTemplateStepsForMemberRows).not.toHaveBeenCalled();
  });

  test("createMemberWithSteps inserts member then copies template", async () => {
    const member = await createMemberWithSteps({ listId: "list-1", contactCid: "C1" });
    expect(insertProjectListMember).toHaveBeenCalled();
    expect(stepsModel.copyTemplateStepsForMemberRows).toHaveBeenCalledWith("m-1", LIST.steps);
    expect(member.id).toBe("m-1");
  });
});

describe("2. meeting step cannot be done without note", () => {
  test("service refuses done without meeting note", async () => {
    stepsModel.getMemberStepById.mockResolvedValue({ id: "s2", member_id: "m-1", position: 2, title: "Meeting", kind: "meeting", status: "todo", meeting_note: null, response: null, updated_at: "2026-01-01T00:00:00Z" });
    stepsModel.listMemberSteps.mockResolvedValue([{ id: "s2", member_id: "m-1", position: 2, title: "Meeting", kind: "meeting", status: "todo" }]);
    const out = await updateStep({ listId: "list-1", memberId: "m-1", stepId: "s2", patch: { status: "done" }, actor: { cid: "U1" } });
    expect(out.ok).toBe(false);
    expect(out.status).toBe(400);
    expect(out.error).toBe("crm.projectLists.steps.errors.meetingNoteRequired");
    expect(stepsModel.updateMemberStep).not.toHaveBeenCalled();
  });

  test("service allows done when meeting note exists", async () => {
    stepsModel.getMemberStepById.mockResolvedValue({ id: "s2", member_id: "m-1", position: 2, title: "Meeting", kind: "meeting", status: "todo", meeting_note: "Talked budget", response: null, updated_at: "2026-01-01T00:00:00Z" });
    stepsModel.listMemberSteps.mockResolvedValue([{ id: "s2" }]);
    const out = await updateStep({ listId: "list-1", memberId: "m-1", stepId: "s2", patch: { status: "done" }, actor: { cid: "U1" } });
    expect(out.ok).toBe(true);
    expect(stepsModel.updateMemberStep).toHaveBeenCalled();
  });
});

describe("3. add/reorder keeps positions unique and consecutive", () => {
  test("addStep inserts and reorders positions", async () => {
    stepsModel.listMemberSteps
      .mockResolvedValueOnce([{ id: "s1", position: 1, title: "A", status: "todo" }]) // getMemberStepsBundle
      .mockResolvedValueOnce([{ id: "s1", position: 1, title: "A", status: "todo" }, { id: "s-new", position: 2, title: "B", status: "todo" }]); // after insert
    stepsModel.getMemberStepById.mockResolvedValue({ id: "s-new", position: 2, title: "B", status: "todo" });
    const out = await addStep({ listId: "list-1", memberId: "m-1", title: "B", kind: "contact", actor: { cid: "U1" } });
    expect(out.ok).toBe(true);
    expect(stepsModel.insertMemberStep).toHaveBeenCalled();
    expect(stepsModel.reorderMemberStepPositions).toHaveBeenCalled();
  });

  test("moveStep swaps adjacent positions via reorder", async () => {
    stepsModel.listMemberSteps.mockResolvedValue([
      { id: "s1", position: 1, title: "A", status: "todo", member_id: "m-1" },
      { id: "s2", position: 2, title: "B", status: "todo", member_id: "m-1" },
    ]);
    const out = await moveStep({ listId: "list-1", memberId: "m-1", stepId: "s2", direction: "up" });
    expect(out.ok).toBe(true);
    expect(stepsModel.reorderMemberStepPositions).toHaveBeenCalledWith("m-1", ["s2", "s1"]);
  });
});

describe("4. derived summary", () => {
  test("current step is first todo; next action is its due date; last response rule", () => {
    const summary = deriveStepSummary([
      { position: 1, title: "A", status: "done", response: "old", due_at: "2026-01-01", updated_at: "2026-01-01T00:00:00Z" },
      { position: 2, title: "B", status: "todo", response: null, due_at: "2026-12-20", updated_at: "2026-01-02T00:00:00Z" },
      { position: 3, title: "C", status: "todo", response: "latest", due_at: "2026-12-25", updated_at: "2026-01-03T00:00:00Z" },
    ]);
    expect(summary.currentStep).toEqual({ position: 2, title: "B", status: "todo" });
    expect(summary.nextActionAt).toBe("2026-12-20");
    expect(summary.lastResponse).toBe("latest");
  });

  test("no todo means no current step / next action", () => {
    const summary = deriveStepSummary([{ position: 1, title: "A", status: "done", response: "x", due_at: "2026-01-01", updated_at: "2026-01-01T00:00:00Z" }]);
    expect(summary.currentStep).toBeNull();
    expect(summary.nextActionAt).toBeNull();
    expect(summary.lastResponse).toBe("x");
  });
});

describe("5. getListSummariesForContacts contract shape", () => {
  test("returns exact shape and omits cids with no list", async () => {
    db.execute.mockResolvedValueOnce({ rows: [
      { member_id: "m1", position: 1, title: "Call", status: "done", response: "Ok", due_at: "2026-12-01", updated_at: "2026-12-12T09:40:00Z", created_at: "2026-12-01T00:00:00Z", contact_cid: "CID-1", member_updated_at: "2026-12-12T09:40:00Z", list_id: "L1", list_name: "Sponsors 2027", project_id: "P1", project_name: "Launch Lab" },
      { member_id: "m1", position: 2, title: "Follow-up", status: "todo", response: null, due_at: "2026-12-20", updated_at: "2026-12-12T09:40:00Z", created_at: "2026-12-02T00:00:00Z", contact_cid: "CID-1", member_updated_at: "2026-12-12T09:40:00Z", list_id: "L1", list_name: "Sponsors 2027", project_id: "P1", project_name: "Launch Lab" },
    ] });
    const out = await getListSummariesForContacts(["CID-1", "CID-2"]);
    expect(Object.keys(out)).toEqual(["CID-1"]);
    expect(out["CID-2"]).toBeUndefined();
    expect(out["CID-1"]).toHaveLength(1);
    const entry = out["CID-1"][0];
    expect(Object.keys(entry).sort()).toEqual(["currentStep","lastResponse","listId","listName","nextActionAt","projectId","projectName","updatedAt"].sort());
    expect(entry.listId).toBe("L1");
    expect(entry.listName).toBe("Sponsors 2027");
    expect(entry.projectId).toBe("P1");
    expect(entry.projectName).toBe("Launch Lab");
    expect(entry.currentStep).toEqual({ position: 2, title: "Follow-up", status: "todo" });
    expect(entry.lastResponse).toBe("Ok");
    expect(entry.nextActionAt).toBe("2026-12-20");
    expect(typeof entry.updatedAt).toBe("string");
  });

  test("members without steps stay separate, and pg Date due dates come back as YYYY-MM-DD", async () => {
    const base = { position: null, title: null, status: null, response: null, due_at: null, updated_at: null, created_at: null, member_updated_at: "2026-12-12T09:40:00Z", project_id: "P1", project_name: "Launch Lab" };
    db.execute.mockResolvedValueOnce({ rows: [
      { ...base, member_id: "m1", contact_cid: "CID-1", list_id: "L1", list_name: "Sponsors" },
      { ...base, member_id: "m2", contact_cid: "CID-1", list_id: "L2", list_name: "Partners" },
      { ...base, member_id: "m3", contact_cid: "CID-2", list_id: "L1", list_name: "Sponsors", position: 1, title: "Call", status: "todo", due_at: new Date(2026, 11, 20), updated_at: "2026-12-12T09:40:00Z" },
    ] });
    const out = await getListSummariesForContacts(["CID-1", "CID-2"]);
    expect(out["CID-1"].map((e) => e.listId)).toEqual(["L1", "L2"]);
    expect(out["CID-1"][0].currentStep).toBeNull();
    expect(out["CID-2"][0].nextActionAt).toBe("2026-12-20");
  });

  test("one SQL round trip for many cids", async () => {
    db.execute.mockResolvedValueOnce({ rows: [] });
    await getListSummariesForContacts(["A","B","C"]);
    expect(db.execute).toHaveBeenCalledTimes(1);
    const call = db.execute.mock.calls[0][0];
    expect(call.args).toEqual(["A","B","C"]);
  });
});

describe("6. timeline events on step changes", () => {
  test("status change writes one timeline event with context_module crm_lists", async () => {
    stepsModel.getMemberStepById.mockResolvedValue({ id: "s1", member_id: "m-1", position: 1, title: "Call", kind: "contact", status: "todo", meeting_note: null, response: null, updated_at: "2026-01-01T00:00:00Z" });
    stepsModel.listMemberSteps.mockResolvedValue([{ id: "s1" }]);
    await updateStep({ listId: "list-1", memberId: "m-1", stepId: "s1", patch: { status: "no_answer" }, actor: { cid: "U1" } });
    expect(insertListTimelineEvent).toHaveBeenCalledTimes(1);
    const event = insertListTimelineEvent.mock.calls[0][0];
    expect(event.cid).toBe("C1");
    expect(event.eventType).toBe("crm_list_step_no_answer");
    expect(event.listId).toBe("list-1");
    expect(event.metadata).toMatchObject({ context_module: "crm_lists", listId: "list-1", projectId: "proj-1", memberId: "m-1", stepId: "s1" });
  });
});
