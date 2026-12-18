/**
 * THE VENTURE'S EXTERNAL ADDRESS — the one link the staff and admin Data Room tabs show.
 *
 * The staff tab keeps the room's heading and, under it, a single link to where
 * the Venture's information is kept outside the platform. What must hold:
 *
 *   1. reading it is the Data Room's own view right; setting it is the
 *      CONFIGURE right, so a plain member cannot move the door;
 *   2. only `http(s)` is stored — a `javascript:` URL is a link the screen
 *      would hand straight to a browser;
 *   3. an empty URL removes the link instead of storing an empty one;
 *   4. a viewer the Data Room refuses gets the same 404 as a venture that does
 *      not exist, so the route cannot be used to probe.
 */

const fs = require("node:fs");
const path = require("node:path");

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

const {
  getDataRoomExternalLink,
  setDataRoomExternalLink,
} = require("@/services/ventures/dataRoom");

const VENTURE = "VNT-1";
const VENTURE_UUID = "11111111-1111-1111-1111-111111111111";

const leadManagerSession = { cid: "USR-LEAD", role: "staff", name: "Lead" };
const memberSession = { cid: "USR-MEMBER", role: "member", name: "Member" };
const strangerSession = { cid: "USR-NOBODY", role: "member", name: "Nobody" };

function makeDb({ stored = null, leadManager = false, membership = null } = {}) {
  const writes = [];
  return {
    writes,
    execute: jest.fn(async (statement) => {
      const sql = statement.sql || "";
      if (sql.includes("SELECT id::text AS id FROM ventures")) {
        return { rows: [{ id: VENTURE_UUID }] };
      }
      if (sql.includes("FROM venture_members")) return { rows: membership ? [membership] : [] };
      if (sql.includes("responsibility_code")) return { rows: leadManager ? [{ id: 1 }] : [] };
      if (sql.includes("INSERT INTO venture_data_room_external")) {
        writes.push({ kind: "set", args: statement.args });
        return { rows: [] };
      }
      if (sql.includes("DELETE FROM venture_data_room_external")) {
        writes.push({ kind: "delete", args: statement.args });
        return { rows: [] };
      }
      if (sql.includes("FROM venture_data_room_external")) {
        return { rows: stored ? [stored] : [] };
      }
      return { rows: [] };
    }),
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  resolveInvestorScope.mockResolvedValue({ management: false, profileId: null });
  hasAnyVentureAssignment.mockResolvedValue(false);
  hasVentureCapability.mockResolvedValue(false);
  canManageVerification.mockResolvedValue({ allowed: false });
});

describe("getDataRoomExternalLink", () => {
  test("a venture member reads the link but is not offered the button", async () => {
    const db = makeDb({
      membership: { member_type: "member" },
      stored: { url: "https://drive.example.com/venture-1", label: null, updated_at: null },
    });

    const result = await getDataRoomExternalLink({ ventureId: VENTURE, session: memberSession, database: db });

    expect(result.ok).toBe(true);
    expect(result.link.url).toBe("https://drive.example.com/venture-1");
    expect(result.can_edit).toBe(false);
  });

  test("the Venture Manager is offered the button", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({ leadManager: true });

    const result = await getDataRoomExternalLink({ ventureId: VENTURE, session: leadManagerSession, database: db });

    expect(result.ok).toBe(true);
    expect(result.link).toBe(null);
    expect(result.can_edit).toBe(true);
  });

  test("someone the Data Room refuses gets a 404, not an empty link", async () => {
    const db = makeDb({});

    const result = await getDataRoomExternalLink({ ventureId: VENTURE, session: strangerSession, database: db });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(404);
  });
});

describe("the Super Admin", () => {
  const adminSession = { cid: "USR-ADMIN", role: "super_admin", name: "Admin" };

  test("a portfolio holder is offered the button and may set the link", async () => {
    const db = makeDb({});

    const read = await getDataRoomExternalLink({ ventureId: VENTURE, session: adminSession, database: db });
    expect(read.can_edit).toBe(true);

    const result = await setDataRoomExternalLink({
      ventureId: VENTURE,
      session: adminSession,
      url: "https://drive.example.com/venture-1",
      database: db,
    });
    expect(result.ok).toBe(true);
    expect(db.writes.map((entry) => entry.kind)).toEqual(["set"]);
  });

  test("the admin and staff tabs are the same screen", () => {
    const read = (file) => fs.readFileSync(path.join(process.cwd(), file), "utf8");
    for (const file of [
      "src/spaces/admin/components/ventures/views/VentureDataRoomView.js",
      "src/app/staff/lead-manager/ventures/[id]/page.js",
    ]) {
      expect(read(file)).toContain("<VentureDataRoomLink ventureId={id} />");
      expect(read(file)).not.toContain("<VentureDataRoom ");
    }
  });
});

describe("setDataRoomExternalLink", () => {
  test("the Venture Manager sets it, trimmed", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({ leadManager: true });

    const result = await setDataRoomExternalLink({
      ventureId: VENTURE,
      session: leadManagerSession,
      url: "  https://drive.example.com/venture-1  ",
      database: db,
    });

    expect(result.ok).toBe(true);
    const write = db.writes.find((entry) => entry.kind === "set");
    expect(write.args[1]).toBe("https://drive.example.com/venture-1");
    expect(write.args[3]).toBe("USR-LEAD");
  });

  test("a plain venture member may not move the door", async () => {
    const db = makeDb({ membership: { member_type: "member" } });

    const result = await setDataRoomExternalLink({
      ventureId: VENTURE,
      session: memberSession,
      url: "https://elsewhere.example.com",
      database: db,
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe(403);
    expect(db.writes).toHaveLength(0);
  });

  test("a link that is not http(s) is refused before any write", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({ leadManager: true });

    for (const url of ["javascript:alert(1)", "data:text/html,<script>", "drive.example.com"]) {
      const result = await setDataRoomExternalLink({
        ventureId: VENTURE,
        session: leadManagerSession,
        url,
        database: db,
      });
      expect(result.ok).toBe(false);
      expect(result.status).toBe(400);
    }
    expect(db.writes).toHaveLength(0);
  });

  test("an empty url removes the link", async () => {
    hasAnyVentureAssignment.mockResolvedValue(true);
    const db = makeDb({ leadManager: true, stored: { url: "https://old.example.com" } });

    const result = await setDataRoomExternalLink({
      ventureId: VENTURE,
      session: leadManagerSession,
      url: "   ",
      database: db,
    });

    expect(result.ok).toBe(true);
    expect(result.link).toBe(null);
    expect(db.writes.map((entry) => entry.kind)).toEqual(["delete"]);
  });
});
