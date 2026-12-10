/**
 * createProjectWithLeads — the creator always ends up on the project.
 */
const mockCreateProject = jest.fn().mockResolvedValue({ rows: [{ id: "P1" }] });
const mockUpsertLead = jest.fn().mockResolvedValue({ rows: [] });
const mockInsertMember = jest.fn().mockResolvedValue({ rows: [{ id: 1 }] });
const mockNotify = jest.fn().mockResolvedValue({ rows: [] });
jest.mock("@/models/projects", () => ({
  createProject: (...args) => mockCreateProject(...args),
  upsertProjectLeadMember: (...args) => mockUpsertLead(...args),
  insertProjectMemberIfMissing: (...args) => mockInsertMember(...args),
  createProjectAssignmentNotification: (...args) => mockNotify(...args),
}));
jest.mock("@/services/authorization/listingScope", () => ({ resolveOwnScope: jest.fn() }));
jest.mock("@/models/authorization/index", () => ({ getAuthorizationContext: jest.fn(), authorize: jest.fn() }));

const { createProjectWithLeads } = require("@/services/projects/workspace");

beforeEach(() => jest.clearAllMocks());

it("makes the creator the lead and owner when nobody else was named", async () => {
  await createProjectWithLeads({ name: "Pilot", creatorCid: "STAFF1" });
  expect(mockCreateProject.mock.calls[0][7]).toBe("STAFF1"); // owner_id
  expect(mockUpsertLead).toHaveBeenCalledWith("P1", "STAFF1");
  expect(mockNotify).not.toHaveBeenCalled(); // no notification to oneself
});

it("adds the creator as a member next to the named leads, and the collaborators", async () => {
  await createProjectWithLeads({
    name: "Pilot",
    creatorCid: "STAFF1",
    assignedPmIds: ["LEAD1"],
    memberIds: ["M1", "LEAD1"],
  });
  expect(mockCreateProject.mock.calls[0][7]).toBe("LEAD1");
  expect(mockUpsertLead).toHaveBeenCalledWith("P1", "LEAD1");
  const added = mockInsertMember.mock.calls.map((call) => call[1]);
  expect(added).toEqual(expect.arrayContaining(["STAFF1", "M1"]));
  expect(mockNotify).toHaveBeenCalledTimes(1);
  expect(JSON.parse(mockCreateProject.mock.calls[0][6]).created_by).toBe("STAFF1");
});
