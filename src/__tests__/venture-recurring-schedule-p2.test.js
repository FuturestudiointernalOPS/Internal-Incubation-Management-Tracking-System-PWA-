/**
 * P2 — a live recurring schedule BOOKS its sessions (service + route level, no database).
 *
 * The promises:
 *   • a draft books nothing; activating it books one session per occurrence up
 *     to the horizon, never one in the past;
 *   • an occurrence skipped or cancelled on purpose gets no session, a moved one
 *     is booked at its new time;
 *   • pause cancels the meetings to come, resume brings them back;
 *   • a generated meeting cancelled by hand becomes an exception of the rule;
 *   • the daily sweep is behind the cron secret, and reachable without a session;
 *   • a DATE column read back as a JS Date is still "YYYY-MM-DD".
 */

jest.mock("@/lib/db", () => ({ initDb: jest.fn(async () => ({})) }));
jest.mock("@/services/ventures/schema", () => ({ ensureVentureSchema: jest.fn(async () => true) }));
jest.mock("@/models/ventureIdentityStore", () => ({ resolveVentureInternalId: jest.fn(async (ref) => ref) }));
jest.mock("@/models/ventureSessionSchedulesStore", () => ({
  selectScheduleById: jest.fn(),
  selectSchedulesByVenture: jest.fn(),
  insertScheduleRow: jest.fn(),
  closeScheduleRow: jest.fn(),
  setScheduleStatusRow: jest.fn(),
  selectScheduleExceptions: jest.fn(),
  selectSchedulesByStatus: jest.fn(),
  upsertOccurrenceSession: jest.fn(),
  cancelScheduleSessionsFrom: jest.fn(),
  selectSessionScheduleLink: jest.fn(),
  insertScheduleException: jest.fn(),
}));

const store = require("@/models/ventureSessionSchedulesStore");
const { dateOnly } = require("@/services/ventures/recurringSchedules/occurrences");
const {
  materializeSchedule,
  recordManualCancellation,
  sweepSchedules,
  HORIZON_DAYS,
} = require("@/services/ventures/recurringSchedules/materialize");
const { setScheduleStatus } = require("@/services/ventures/recurringSchedules");

// Wednesday 2026-12-09, 12:00 UTC. The rule meets on Tuesdays 16:00 and
// Fridays 15:00 in Porto-Novo (UTC+1), every week, from 2026-12-01.
const NOW = new Date("2026-12-09T12:00:00Z");
const ROW = {
  id: 5,
  venture_id: "uuid-venture",
  title: "Weekly coaching",
  description: "Rhythm",
  session_type: "coaching",
  timezone: "Africa/Porto-Novo",
  frequency: "weekly",
  interval_count: 1,
  slots: [
    { weekday: 2, start: "16:00", minutes: 30 },
    { weekday: 5, start: "15:00", minutes: 50 },
  ],
  valid_from: new Date(2026, 11, 1), // what the driver returns for a DATE
  valid_until: null,
  max_occurrences: null,
  status: "active",
  staff_cid: "USR_COACH",
  staff_name: "Coach",
  milestone_ref: null,
  version: 1,
  created_by: "USR_1",
};

beforeEach(() => {
  jest.clearAllMocks();
  store.selectScheduleExceptions.mockResolvedValue({ rows: [] });
  store.upsertOccurrenceSession.mockResolvedValue({ rows: [{ id: 1, inserted: true }] });
  store.cancelScheduleSessionsFrom.mockResolvedValue({ rows: [{ id: 1 }, { id: 2 }] });
  store.insertScheduleException.mockResolvedValue({ rows: [] });
});

describe("dates read back from the database", () => {
  test("a JS Date is read by its local parts, a string is cut", () => {
    expect(dateOnly(new Date(2026, 11, 10))).toBe("2026-12-10");
    expect(dateOnly("2026-12-10T00:00:00Z")).toBe("2026-12-10");
    expect(dateOnly(null)).toBeNull();
  });
});

describe("materialising a schedule", () => {
  test("a draft books nothing", async () => {
    const result = await materializeSchedule({ ...ROW, status: "draft" }, { now: NOW });
    expect(result).toEqual({ created: 0, restored: 0 });
    expect(store.upsertOccurrenceSession).not.toHaveBeenCalled();
  });

  test("a live schedule books every future occurrence up to the horizon, none in the past", async () => {
    const result = await materializeSchedule(ROW, { now: NOW });

    const calls = store.upsertOccurrenceSession.mock.calls.map(([args]) => args);
    // From Wed 9 Dec: Fri 11 is the first meeting (Tue 8 is already past).
    expect(calls[0]).toEqual(expect.objectContaining({
      occurrenceKey: "2026-12-11T15:00",
      startTime: "2026-12-11T14:00:00.000Z",
      endTime: "2026-12-11T14:50:00.000Z",
      scheduleId: 5,
      scheduleVersion: 1,
      ventureId: "uuid-venture",
      coachContactId: "USR_COACH",
      createdBy: "USR_1",
    }));
    expect(calls.every((call) => new Date(call.startTime) > NOW)).toBe(true);
    const horizon = new Date(NOW.getTime() + (HORIZON_DAYS + 1) * 86400000);
    expect(calls.every((call) => new Date(call.startTime) < horizon)).toBe(true);
    // Two meetings a week over ~60 days.
    expect(calls.length).toBeGreaterThanOrEqual(16);
    expect(calls.length).toBeLessThanOrEqual(18);
    expect(result.created).toBe(calls.length);
  });

  test("a skipped or cancelled occurrence gets no session; a moved one is booked at its new time", async () => {
    store.selectScheduleExceptions.mockResolvedValue({
      rows: [
        { occurrence_key: "2026-12-11T15:00", kind: "cancel" },
        { occurrence_key: "2026-12-15T16:00", kind: "skip" },
        { occurrence_key: "2026-12-18T15:00", kind: "move", moved_to: "2026-12-19T09:00:00Z" },
      ],
    });
    await materializeSchedule(ROW, { now: NOW });

    const keys = store.upsertOccurrenceSession.mock.calls.map(([args]) => args.occurrenceKey);
    expect(keys).not.toContain("2026-12-11T15:00");
    expect(keys).not.toContain("2026-12-15T16:00");
    const moved = store.upsertOccurrenceSession.mock.calls.map(([args]) => args).find((args) => args.occurrenceKey === "2026-12-18T15:00");
    expect(moved.startTime).toBe("2026-12-19T09:00:00.000Z");
    expect(moved.endTime).toBe("2026-12-19T09:50:00.000Z");
  });

  test("an occurrence that already has its session is counted as restored, not created", async () => {
    store.upsertOccurrenceSession.mockResolvedValue({ rows: [{ id: 1, inserted: false }] });
    const result = await materializeSchedule(ROW, { now: NOW });
    expect(result.created).toBe(0);
    expect(result.restored).toBeGreaterThan(0);
  });

  test("the sweep books every live schedule and reports a failure without stopping", async () => {
    store.selectSchedulesByStatus.mockResolvedValue({ rows: [ROW, { ...ROW, id: 6 }] });
    store.upsertOccurrenceSession
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValue({ rows: [{ id: 1, inserted: true }] });

    const report = await sweepSchedules({ now: NOW });
    expect(store.selectSchedulesByStatus).toHaveBeenCalledWith("active");
    expect(report.schedules).toBe(2);
    expect(report.failed).toEqual([{ id: 5, error: "boom" }]);
    expect(report.created).toBeGreaterThan(0);
  });
});

describe("activate, pause, resume", () => {
  const withRow = (row) => {
    store.selectScheduleById.mockResolvedValue({ rows: [row] });
    store.setScheduleStatusRow.mockImplementation(async (_id, status) => ({ rows: [{ ...row, status }] }));
  };

  test("activating a draft makes it live and books its sessions", async () => {
    withRow({ ...ROW, status: "draft", venture_id: "VNT-1" });
    const result = await setScheduleStatus({ ventureRef: "VNT-1", scheduleId: 5, action: "activate" });

    expect(store.setScheduleStatusRow).toHaveBeenCalledWith(5, "active");
    expect(store.upsertOccurrenceSession).toHaveBeenCalled();
    expect(result.schedule.status).toBe("active");
    expect(result.sessions.created).toBeGreaterThan(0);
  });

  test("only a draft can be activated", async () => {
    withRow({ ...ROW, status: "active", venture_id: "VNT-1" });
    const result = await setScheduleStatus({ ventureRef: "VNT-1", scheduleId: 5, action: "activate" });
    expect(result.errors).toContain("venture.schedule.error.action");
    expect(store.setScheduleStatusRow).not.toHaveBeenCalled();
  });

  test("pausing cancels the meetings still to come", async () => {
    withRow({ ...ROW, status: "active", venture_id: "VNT-1" });
    const result = await setScheduleStatus({ ventureRef: "VNT-1", scheduleId: 5, action: "pause" });

    expect(store.setScheduleStatusRow).toHaveBeenCalledWith(5, "paused");
    expect(store.cancelScheduleSessionsFrom).toHaveBeenCalledWith(5, expect.any(String));
    expect(result.sessions.cancelled).toBe(2);
    expect(store.upsertOccurrenceSession).not.toHaveBeenCalled();
  });

  test("a draft cannot be paused", async () => {
    withRow({ ...ROW, status: "draft", venture_id: "VNT-1" });
    const result = await setScheduleStatus({ ventureRef: "VNT-1", scheduleId: 5, action: "pause" });
    expect(result.errors).toContain("venture.schedule.error.action");
  });
});

describe("a generated meeting cancelled by hand", () => {
  test("becomes a `cancel` exception of its rule", async () => {
    store.selectSessionScheduleLink.mockResolvedValue({ rows: [{ schedule_id: 5, occurrence_key: "2026-12-11T15:00" }] });
    expect(await recordManualCancellation(42, "USR_1")).toBe(true);
    expect(store.insertScheduleException).toHaveBeenCalledWith(
      expect.objectContaining({ scheduleId: 5, occurrenceKey: "2026-12-11T15:00", kind: "cancel" }),
    );
  });

  test("a hand-booked session is not part of any rule", async () => {
    store.selectSessionScheduleLink.mockResolvedValue({ rows: [{ schedule_id: null, occurrence_key: null }] });
    expect(await recordManualCancellation(43)).toBe(false);
    expect(store.insertScheduleException).not.toHaveBeenCalled();
  });
});

describe("the daily sweep endpoint", () => {
  const ORIGINAL = process.env.CRON_SECRET;
  const post = (headers = {}) => {
    const route = require("@/app/api/recurring-sessions/sweep/route");
    return route.POST(new Request("http://localhost/api/recurring-sessions/sweep", { method: "POST", headers }));
  };
  afterAll(() => {
    if (ORIGINAL === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = ORIGINAL;
  });

  test("an unconfigured deployment refuses", async () => {
    delete process.env.CRON_SECRET;
    const response = await post({ "x-cron-secret": "anything" });
    expect(response.status).toBe(503);
    expect(store.selectSchedulesByStatus).not.toHaveBeenCalled();
  });

  test("a wrong secret is refused", async () => {
    process.env.CRON_SECRET = "right";
    const response = await post({ "x-cron-secret": "wrong" });
    expect(response.status).toBe(403);
    expect(store.selectSchedulesByStatus).not.toHaveBeenCalled();
  });

  test("the right secret runs the sweep", async () => {
    process.env.CRON_SECRET = "right";
    store.selectSchedulesByStatus.mockResolvedValue({ rows: [] });
    const response = await post({ authorization: "Bearer right" });
    const body = await response.json();
    expect(response.status).toBe(200);
    expect(body).toEqual(expect.objectContaining({ success: true, schedules: 0 }));
  });

  test("a clock without a session gets past the login wall", () => {
    const { proxy } = require("@/proxy");
    const pathname = "/api/recurring-sessions/sweep";
    const res = proxy({ nextUrl: { pathname }, url: `https://app.example${pathname}`, cookies: { get: () => undefined } });
    expect(res.status).toBe(200);
  });
});
