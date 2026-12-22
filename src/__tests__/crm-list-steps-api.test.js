/** @jest-environment node */

jest.mock("@/lib/db", () => ({ __esModule: true, default: { execute: jest.fn() } }));
jest.mock("@/lib/api/createHandler", () => ({ createHandler: (handler) => handler }));
jest.mock("@/models/crm/projectListsSchema", () => ({ ensureCrmProjectListsSchema: jest.fn(async () => {}) }));
jest.mock("@/models/authorization/index", () => ({
  requireAuthorization: jest.fn(async () => null),
}));
jest.mock("@/server/auth/session", () => ({ getSession: jest.fn(async () => ({ cid: "U1", name: "User" })) }));
jest.mock("@/services/crm/listMemberSteps", () => ({
  getMemberStepsBundle: jest.fn(),
  addStep: jest.fn(),
  updateStep: jest.fn(),
  reorderSteps: jest.fn(),
  moveStep: jest.fn(),
}));
jest.mock("@/services/crm/listMemberNotes", () => ({
  getNotes: jest.fn(),
}));

const { requireAuthorization } = require("@/models/authorization/index");
const stepsSvc = require("@/services/crm/listMemberSteps");
const notesSvc = require("@/services/crm/listMemberNotes");
const { GET, POST } = require("@/app/api/crm/lists/[listId]/members/[memberId]/steps/route");
const { PATCH } = require("@/app/api/crm/lists/[listId]/members/[memberId]/steps/[stepId]/route");

function req(body) {
  return { json: async () => body, url: "http://x" };
}

describe("steps API", () => {
  beforeEach(() => jest.clearAllMocks());

  test("GET requires crm view and returns bundle", async () => {
    stepsSvc.getMemberStepsBundle.mockResolvedValue({ ok: true, status: 200, member: { id: "m1" }, list: { id: "l1" }, steps: [{ id: "s1" }] });
    notesSvc.getNotes.mockResolvedValue({ ok: true, notes: [{ id: "n1" }] });
    const res = await GET(req({}), { params: Promise.resolve({ listId: "l1", memberId: "m1" }) });
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "view");
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.steps).toHaveLength(1);
    expect(data.notes).toHaveLength(1);
  });

  test("PATCH refuses meeting step done without note (service 400 propagated)", async () => {
    stepsSvc.updateStep.mockResolvedValue({ ok: false, status: 400, error: "crm.projectLists.steps.errors.meetingNoteRequired" });
    const res = await PATCH(req({ status: "done" }), { params: Promise.resolve({ listId: "l1", memberId: "m1", stepId: "s2" }) });
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "edit");
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toBe("crm.projectLists.steps.errors.meetingNoteRequired");
  });

  test("POST add step requires edit", async () => {
    stepsSvc.addStep.mockResolvedValue({ ok: true, status: 201, step: { id: "s2" } });
    const res = await POST(req({ title: "New" }), { params: Promise.resolve({ listId: "l1", memberId: "m1" }) });
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "edit");
    expect(res.status).toBe(201);
  });
});
