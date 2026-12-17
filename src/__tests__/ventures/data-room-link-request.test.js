/**
 * "A link to it is enough" — the Data Room's link request.
 *
 * The Venture Manager used to say what a Venture owes through a second screen
 * (the Data bank's document types, with its `upload | external` method). That
 * screen is gone from the staff space; the asking lives in the Data Room now, as
 * a requirement LEVEL plus — where the answer is not a file — a link request.
 *
 * What must hold:
 *   1. asking for a link is the CONFIGURE right, not the upload right: the
 *      Venture Manager may ask, a plain member may not;
 *   2. it never touches the requirement level, so readiness is unchanged by it;
 *   3. withdrawing the ask clears the note and the author with it;
 *   4. an unknown category is refused before anything is written.
 */

const mockExecute = jest.fn();

jest.mock("@/lib/db", () => ({
  __esModule: true,
  default: { execute: (...args) => mockExecute(...args) },
  initDb: jest.fn().mockResolvedValue(true),
}));

jest.mock("@/models/authorization/investorScope", () => ({
  resolveInvestorScope: jest.fn(),
}));
jest.mock("@/models/authorization/index", () => ({
  getAuthorizationContext: jest.fn(async (session) => ({
    role: session?.role,
    isSuperAdmin: session?.role === "super_admin",
    effective: {},
    restrictions: {},
  })),
}));
jest.mock("@/services/ventures/permissions", () => ({
  hasAnyVentureAssignment: jest.fn(),
  hasVentureCapability: jest.fn(),
}));
jest.mock("@/services/ventures/verification/categories", () => ({
  canManageVerification: jest.fn(),
}));
jest.mock("@/services/ventures/activity", () => ({
  notifyVentureFounders: jest.fn().mockResolvedValue(undefined),
}));

const { resolveInvestorScope } = require("@/models/authorization/investorScope");
const { hasAnyVentureAssignment, hasVentureCapability } = require("@/services/ventures/permissions");
const { canManageVerification } = require("@/services/ventures/verification/categories");

const { requestDataRoomLink, loadDataRoomRequirements } = require("@/services/ventures/dataRoom");

const VENTURE = "VNT-1";
const VENTURE_UUID = "11111111-1111-1111-1111-111111111111";

const leadManagerSession = { cid: "USR-LEAD", role: "staff", name: "Lead" };
const memberSession = { cid: "USR-MEMBER", role: "member", name: "Member" };

/**
 * A database double. `rows` is what a requirements read answers; every write is
 * recorded so a test can assert WHAT was written, not only that it was.
 */
function makeDb({ requirementRows = [], leadManager = false, membership = null } = {}) {
  const writes = [];
  const db = {
    writes,
    execute: jest.fn(async (statement) => {
      const sql = statement.sql || "";
      if (sql.includes("SELECT id::text AS id FROM ventures")) {
        return { rows: [{ id: VENTURE_UUID }] };
      }
      if (sql.includes("SELECT business_stage")) return { rows: [{ business_stage: "growth" }] };
      if (sql.includes("FROM venture_members")) return { rows: membership ? [membership] : [] };
      if (sql.includes("responsibility_code")) return { rows: leadManager ? [{ id: 1 }] : [] };
      if (sql.includes("UPDATE venture_data_room_requirements")) {
        writes.push({ sql, args: statement.args });
        return { rows: [] };
      }
      if (sql.includes("INSERT INTO venture_data_room_requirements")) {
        writes.push({ sql, args: statement.args });
        return { rows: [] };
      }
      if (sql.includes("FROM venture_data_room_requirements")) return { rows: requirementRows };
      return { rows: [] };
    }),
  };
  return db;
}

beforeEach(() => {
  jest.clearAllMocks();
  resolveInvestorScope.mockResolvedValue({ management: false, profileId: null });
  hasAnyVentureAssignment.mockResolvedValue(false);
  hasVentureCapability.mockResolvedValue(false);
  canManageVerification.mockResolvedValue({ allowed: false });
});

describe("requestDataRoomLink", () => {
  test("the Venture Manager may ask, and the ask carries its note", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({
      leadManager: true,
      requirementRows: [{ category: "legal_corporate", level: "required", stage_bucket: "growth" }],
    });

    const result = await requestDataRoomLink({
      ventureId: VENTURE,
      session: leadManagerSession,
      category: "legal_corporate",
      requested: true,
      note: "The registry page for the company",
      database: db,
    });

    expect(result.ok).toBe(true);
    const write = db.writes.find((entry) => entry.sql.includes("link_requested ="));
    expect(write).toBeTruthy();
    expect(write.args[0]).toBe(true);
    expect(write.args[1]).toBe("The registry page for the company");
    expect(write.args[2]).toBe("USR-LEAD");
    // The level column is NOT in the statement: asking is not re-levelling.
    expect(write.sql).not.toMatch(/SET[\s\S]*\blevel\s*=/);
  });

  test("a plain venture member may not ask", async () => {
    const db = makeDb({ membership: { member_type: "member" } });

    const result = await requestDataRoomLink({
      ventureId: VENTURE,
      session: memberSession,
      category: "legal_corporate",
      requested: true,
      database: db,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
    expect(db.writes).toHaveLength(0);
  });

  test("withdrawing the ask clears the note and its author", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({
      leadManager: true,
      requirementRows: [
        { category: "legal_corporate", level: "required", stage_bucket: "growth", link_requested: true },
      ],
    });

    const result = await requestDataRoomLink({
      ventureId: VENTURE,
      session: leadManagerSession,
      category: "legal_corporate",
      requested: false,
      note: "ignored",
      database: db,
    });

    expect(result.ok).toBe(true);
    const write = db.writes.find((entry) => entry.sql.includes("link_requested ="));
    expect(write.args[0]).toBe(false);
    expect(write.args[1]).toBe(null);
    expect(write.args[2]).toBe(null);
    expect(write.sql).toContain("link_requested_at = NULL");
  });

  test("a category that is not a Data Room category is refused before any write", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({ leadManager: true });

    const result = await requestDataRoomLink({
      ventureId: VENTURE,
      session: leadManagerSession,
      category: "not_a_category",
      requested: true,
      database: db,
    });

    expect(result.status).toBe(400);
    expect(db.writes).toHaveLength(0);
  });
});

describe("the requirement a reader receives", () => {
  test("carries the ask, and the level decides readiness on its own", async () => {
    const db = makeDb({
      requirementRows: [
        {
          category: "legal_corporate",
          level: "required",
          stage_bucket: "growth",
          link_requested: true,
          link_request_note: "Registry page",
        },
        { category: "company_overview", level: "required", stage_bucket: "growth" },
      ],
    });

    const requirements = await loadDataRoomRequirements(VENTURE, db);
    const byCategory = Object.fromEntries(requirements.map((row) => [row.category, row]));

    expect(byCategory.legal_corporate.link_requested).toBe(true);
    expect(byCategory.legal_corporate.link_request_note).toBe("Registry page");
    expect(byCategory.company_overview.link_requested).toBe(false);
    // Asking by link changes nothing about what counts.
    expect(byCategory.legal_corporate.counts_toward_readiness).toBe(true);
    expect(byCategory.company_overview.counts_toward_readiness).toBe(true);
  });
});
