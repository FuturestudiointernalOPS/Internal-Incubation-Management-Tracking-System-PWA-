/**
 * CRM project lists — API route tests (real handlers, mocked models).
 * Verifies auth gating (crm.view 403) and basic wiring.
 */

jest.mock("@/lib/api/createHandler", () => ({
  createHandler: (handlerOrOptions, maybeHandler) =>
    typeof handlerOrOptions === "function" ? handlerOrOptions : maybeHandler,
}));
jest.mock("@/server/auth/session", () => ({
  getSession: jest.fn(async () => ({ cid: "admin-1", name: "Admin" })),
}));
jest.mock("@/models/authorization/index", () => ({
  requireAuthorization: jest.fn(),
}));
jest.mock("@/models/crm/projectLists", () => ({
  listProjectLists: jest.fn(),
  getProjectListWithDetails: jest.fn(),
}));
jest.mock("@/models/crm/projectListMembers", () => ({
  listProjectListMembers: jest.fn(),
}));
jest.mock("@/services/crm/projectLists", () => ({
  createProjectList: jest.fn(),
  archiveProjectList: jest.fn(),
  restoreProjectList: jest.fn(),
  deleteProjectListById: jest.fn(),
  updateProjectListDetails: jest.fn(),
}));
jest.mock("@/services/crm/projectListMembers", () => ({
  addListMember: jest.fn(),
  removeListMember: jest.fn(),
  restoreListMember: jest.fn(),
  updateListMember: jest.fn(),
}));

const { NextResponse } = require("next/server");
const { requireAuthorization } = require("@/models/authorization/index");
const { listProjectLists, getProjectListWithDetails } = require("@/models/crm/projectLists");
const { listProjectListMembers } = require("@/models/crm/projectListMembers");

const { GET: getProjectLists } = require("@/app/api/crm/projects/[projectId]/lists/route");
const { GET: getList } = require("@/app/api/crm/lists/[listId]/route");
const { GET: getMembers } = require("@/app/api/crm/lists/[listId]/members/route");

function deny() {
  return NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 });
}

describe("CRM project lists API auth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("a user without crm.view gets 403 on GET /api/crm/projects/[projectId]/lists", async () => {
    requireAuthorization.mockResolvedValue(deny());

    const res = await getProjectLists({}, { params: Promise.resolve({ projectId: "p1" }) });
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.success).toBe(false);
    expect(listProjectLists).not.toHaveBeenCalled();
    expect(requireAuthorization).toHaveBeenCalledWith("crm", "view");
  });

  test("a user without crm.view gets 403 on GET /api/crm/lists/[listId]", async () => {
    requireAuthorization.mockResolvedValue(deny());

    const res = await getList({}, { params: Promise.resolve({ listId: "l1" }) });
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.success).toBe(false);
    expect(getProjectListWithDetails).not.toHaveBeenCalled();
  });

  test("a user without crm.view gets 403 on GET /api/crm/lists/[listId]/members", async () => {
    requireAuthorization.mockResolvedValue(deny());
    const req = { url: "http://localhost/api/crm/lists/l1/members?status=active" };

    const res = await getMembers(req, { params: Promise.resolve({ listId: "l1" }) });
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.success).toBe(false);
    expect(listProjectListMembers).not.toHaveBeenCalled();
  });

  test("authorized GET returns list payload", async () => {
    requireAuthorization.mockResolvedValue(null);
    listProjectLists.mockResolvedValue({ rows: [{ id: "l1", name: "A" }] });

    const res = await getProjectLists({}, { params: Promise.resolve({ projectId: "p1" }) });
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, lists: [{ id: "l1", name: "A" }] });
  });
});
