import {
  getCurrentWeekEarliestStart,
  getWeekStartDay,
} from "@/lib/constants";
import {
  isCurrentWeek,
  isStartDateAllowed,
} from "@/services/tasks/dates";

/**
 * The backdating window for tasks in the current reporting week.
 *
 * Monday through Saturday, a task may start on any day of that week. After
 * Saturday — on Sunday — the window closes and only today (or later) is
 * accepted. Previous weeks are exempt because they are backfill.
 */

const monday = new Date(2026, 2, 2); // 2 Mar 2026, week 10
const wednesday = new Date(2026, 2, 4);
const saturday = new Date(2026, 2, 7);
const sunday = new Date(2026, 2, 8);

describe("the task backdating window", () => {
  test("the week's Monday is the earliest day from Monday to Saturday", () => {
    expect(getWeekStartDay(monday)).toBe("2026-03-02");
    expect(getCurrentWeekEarliestStart(monday)).toBe("2026-03-02");
    expect(getCurrentWeekEarliestStart(wednesday)).toBe("2026-03-02");
    expect(getCurrentWeekEarliestStart(saturday)).toBe("2026-03-02");
  });

  test("the window closes after Saturday", () => {
    expect(getCurrentWeekEarliestStart(sunday)).toBe("2026-03-08");
  });

  test("days earlier in the same week are accepted until Saturday", () => {
    expect(isCurrentWeek(10, 2026, saturday)).toBe(true);
    expect(isStartDateAllowed("2026-03-02", 10, 2026, saturday)).toBe(true);
    expect(isStartDateAllowed("2026-03-07", 10, 2026, saturday)).toBe(true);
  });

  test("a day before the week's Monday is refused", () => {
    expect(isStartDateAllowed("2026-03-01", 10, 2026, saturday)).toBe(false);
    expect(isStartDateAllowed("2026-02-20", 10, 2026, saturday)).toBe(false);
  });

  test("on Sunday, Monday to Saturday are no longer accepted", () => {
    expect(isStartDateAllowed("2026-03-02", 10, 2026, sunday)).toBe(false);
    expect(isStartDateAllowed("2026-03-07", 10, 2026, sunday)).toBe(false);
    expect(isStartDateAllowed("2026-03-08", 10, 2026, sunday)).toBe(true);
    expect(isStartDateAllowed("2026-03-09", 10, 2026, sunday)).toBe(true);
  });

  test("previous weeks and missing dates are not restricted", () => {
    expect(isStartDateAllowed("2026-02-20", 9, 2026, saturday)).toBe(true);
    expect(isStartDateAllowed(null, 10, 2026, saturday)).toBe(true);
  });
});
