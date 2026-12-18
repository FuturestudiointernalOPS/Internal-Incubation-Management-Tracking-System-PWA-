/**
 * A program's position on its journey: the weeks whose sessions were held, over
 * the weeks it lasts.
 */
import { computeJourneyProgress, reportedCompletion } from "@/services/programs/journeyProgress";

const week = (week_number, completed, count = 1) => ({ week_number, count, completed });

describe("computeJourneyProgress", () => {
  test.each([
    ["no session planned", [], 4, 0],
    ["nothing held yet", [week(1, 0), week(2, 0)], 2, 0],
    ["one week of four", [week(1, 1), week(2, 0), week(3, 0), week(4, 0)], 4, 25],
    ["two weeks of four", [week(1, 1), week(2, 1), week(3, 0), week(4, 0)], 4, 50],
    ["every week held", [week(1, 1), week(2, 1)], 2, 100],
    ["later weeks not planned yet", [week(1, 1)], 4, 25],
    ["half of a week's sessions", [week(1, 1, 2), week(2, 0)], 2, 25],
    ["an empty week behind a held one is passed", [week(1, 1), week(3, 1)], 4, 75],
    ["a skipped session is not passed", [week(1, 0), week(2, 1)], 2, 50],
    ["sessions beyond the duration extend it", [week(1, 1), week(4, 0)], 2, 25],
    ["no declared duration", [week(1, 1), week(2, 0)], null, 50],
    ["a session without a week belongs to week 1", [week(null, 1), week(2, 0)], 2, 50],
  ])("%s", (_label, weeks, durationWeeks, expected) => {
    expect(computeJourneyProgress({ weeks, durationWeeks })).toBe(expected);
  });

  test("database counts arrive as strings", () => {
    expect(
      computeJourneyProgress({
        weeks: [
          { week_number: "1", count: "2", completed: "2" },
          { week_number: "2", count: "1", completed: "0" },
        ],
        durationWeeks: "2",
      }),
    ).toBe(50);
  });
});

describe("reportedCompletion", () => {
  const journey = { weeks: [week(1, 1)], durationWeeks: 4 };

  test.each([
    ["completed", false, 100],
    ["active", true, 100],
    ["planned", false, 0],
    ["active", false, 25],
  ])("status %s, archived %s → %i", (status, isArchived, expected) => {
    expect(reportedCompletion({ status, isArchived, ...journey })).toBe(expected);
  });
});
