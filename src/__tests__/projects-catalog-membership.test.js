/**
 * Projects — the "project name" picker (catalog ranking) and self-service
 * membership (join, task assignee joins the project).
 */

const mockSelectCatalog = jest.fn();
const mockSelectForJoin = jest.fn();
const mockInsertMember = jest.fn();
jest.mock("@/models/projects", () => ({
  selectProjectCatalogForUser: (...args) => mockSelectCatalog(...args),
  selectProjectForJoin: (...args) => mockSelectForJoin(...args),
  insertProjectMemberIfMissing: (...args) => mockInsertMember(...args),
}));
const mockIsMember = jest.fn();
jest.mock("@/models/authorization/accessQueries", () => ({
  isProjectMember: (...args) => mockIsMember(...args),
}));

const { rankProjectCatalog, MAX_FAVORITES } = require("@/services/projects/catalog");
const { joinProject, allowProjectTaskAssignment } = require("@/services/projects/membership");

beforeEach(() => jest.clearAllMocks());

describe("rankProjectCatalog", () => {
  const row = (id, name, taskCount = 0, recentCount = 0, last = null, isMember = false) => ({
    id, name, status: "Active", task_count: taskCount, recent_count: recentCount, last_activity: last, is_member: isMember,
  });

  it("puts the most used projects first, recent work weighing more", () => {
    const ranked = rankProjectCatalog([
      row("a", "Alpha", 2, 0),
      row("b", "Beta", 1, 1),
      row("c", "Charlie"),
    ]);
    expect(ranked.map((project) => [project.id, project.favorite])).toEqual([
      ["b", true],
      ["a", true],
      ["c", false],
    ]);
  });

  it("lists the rest alphabetically, accents ignored", () => {
    const ranked = rankProjectCatalog([row("z", "Zeta"), row("e", "Équipe"), row("a", "alpha")]);
    expect(ranked.map((project) => project.name)).toEqual(["alpha", "Équipe", "Zeta"]);
  });

  it("flags at most MAX_FAVORITES favourites", () => {
    const rows = Array.from({ length: MAX_FAVORITES + 3 }, (_, index) => row(`p${index}`, `P${index}`, index + 1));
    expect(rankProjectCatalog(rows).filter((project) => project.favorite)).toHaveLength(MAX_FAVORITES);
  });

  it("reads the membership flag whatever the driver returns", () => {
    expect(rankProjectCatalog([row("a", "A", 0, 0, null, "t")])[0].isMember).toBe(true);
    expect(rankProjectCatalog([row("a", "A", 0, 0, null, false)])[0].isMember).toBe(false);
  });
});

describe("joinProject", () => {
  it("adds the caller as a member of an open project", async () => {
    mockSelectForJoin.mockResolvedValue({ rows: [{ id: "P1", name: "Pilot", status: "Active" }] });
    mockInsertMember.mockResolvedValue({ rows: [{ id: 1 }] });
    const result = await joinProject({ projectId: "P1", userCid: "U1" });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ success: true, project_id: "P1", already_member: false });
    expect(mockInsertMember).toHaveBeenCalledWith("P1", "U1", "member");
  });

  it("refuses a closed project and an unknown one", async () => {
    mockSelectForJoin.mockResolvedValueOnce({ rows: [{ id: "P1", name: "Old", status: "Archived" }] });
    expect((await joinProject({ projectId: "P1", userCid: "U1" })).status).toBe(400);
    mockSelectForJoin.mockResolvedValueOnce({ rows: [] });
    expect((await joinProject({ projectId: "P9", userCid: "U1" })).status).toBe(404);
    expect(mockInsertMember).not.toHaveBeenCalled();
  });
});

describe("allowProjectTaskAssignment", () => {
  it("lets a project member give a task to any staff, who joins the project", async () => {
    mockSelectForJoin.mockResolvedValue({ rows: [{ id: "P1", owner_id: "OWNER" }] });
    mockIsMember.mockResolvedValue(true);
    mockInsertMember.mockResolvedValue({ rows: [{ id: 3 }] });
    const result = await allowProjectTaskAssignment({ projectId: "P1", assignerCid: "U1", assigneeCid: "U2" });
    expect(result).toEqual({ allowed: true, joined: true });
    expect(mockInsertMember).toHaveBeenCalledWith("P1", "U2", "member");
  });

  it("refuses someone who is neither member nor owner, and adds nobody", async () => {
    mockSelectForJoin.mockResolvedValue({ rows: [{ id: "P1", owner_id: "OWNER" }] });
    mockIsMember.mockResolvedValue(false);
    const result = await allowProjectTaskAssignment({ projectId: "P1", assignerCid: "OUTSIDER", assigneeCid: "U2" });
    expect(result).toEqual({ allowed: false });
    expect(mockInsertMember).not.toHaveBeenCalled();
  });

  it("lets the owner and a moderator assign", async () => {
    mockSelectForJoin.mockResolvedValue({ rows: [{ id: "P1", owner_id: "OWNER" }] });
    mockIsMember.mockResolvedValue(false);
    mockInsertMember.mockResolvedValue({ rows: [] });
    expect((await allowProjectTaskAssignment({ projectId: "P1", assignerCid: "OWNER", assigneeCid: "U2" })).allowed).toBe(true);
    expect((await allowProjectTaskAssignment({ projectId: "P1", assignerCid: "X", assigneeCid: "U2", canModerate: true })).allowed).toBe(true);
  });
});
