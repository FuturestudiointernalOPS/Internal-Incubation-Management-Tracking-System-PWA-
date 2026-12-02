/**
 * Tasks — date helpers (SERVICE layer).
 *
 * The small pure helpers the create/update use cases share: an ISO week number,
 * a strict `YYYY-MM-DD` check, today's date, and "is this the current week?".
 *
 * Extracted so the create service and the update handler use one copy (see
 * docs/LAYER_SPLIT.md).
 */

import { getCurrentWeekEarliestStart } from "@/lib/constants";

/** ISO week number for a date (copied verbatim from the original controller). */
export function getWeekNumber(date) {
  const targetDate = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = targetDate.getUTCDay() || 7;
  targetDate.setUTCDate(targetDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(targetDate.getUTCFullYear(), 0, 1));
  return Math.ceil(((targetDate - yearStart) / 86400000 + 1) / 7);
}

/** Is this a well-formed `YYYY-MM-DD` date string? */
export function isValidDateStr(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !isNaN(new Date(value + "T00:00:00Z").getTime())
  );
}

/** Today, as a local `YYYY-MM-DD`. */
export function todayStr(now = new Date()) {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Is this (week, year) the current reporting week? */
export function isCurrentWeek(weekNumber, yearNumber, now = new Date()) {
  return (
    Number(weekNumber) === getWeekNumber(now) &&
    Number(yearNumber) === now.getFullYear()
  );
}

/**
 * Is `startDate` allowed for a task in the given reporting week?
 *
 * Past weeks are not restricted (backfill). The current week accepts any day
 * from its Monday, but the window closes after Saturday: on Sunday only today
 * (and later) is allowed.
 */
export function isStartDateAllowed(
  startDate,
  weekNumber,
  yearNumber,
  now = new Date(),
) {
  if (!startDate) return true;
  if (!isCurrentWeek(weekNumber, yearNumber, now)) return true;
  return startDate >= getCurrentWeekEarliestStart(now);
}
