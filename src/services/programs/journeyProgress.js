/**
 * Programs — how far a program has got along its journey (SERVICE layer, pure).
 *
 * The journey is the program's weeks, 1 to its declared duration, and a week is
 * behind you when its sessions were held. So a 4-week program whose first two
 * sessions are completed stands at 50%.
 *
 *   - A week with several sessions counts for the share of them completed.
 *   - A week with no session counts as passed once a LATER session is completed
 *     (a fortnightly program is not behind for its empty weeks); before that it
 *     is still ahead.
 *   - A session planned beyond the declared duration extends the journey.
 *   - A session with no week belongs to week 1, as on the participant screens.
 *
 * Deliverable ticks, weekly reports and submissions are deliberately absent:
 * they measure what was filed, not where the program stands.
 *
 * @param {object} input
 * @param {Array<{week_number: any, count: any, completed: any}>} input.weeks
 *        sessions of ONE program, grouped by week
 * @param {number|string|null} input.durationWeeks the declared duration
 * @returns {number} 0–100, rounded
 */
export function computeJourneyProgress({ weeks = [], durationWeeks = null } = {}) {
  const byWeek = new Map();
  for (const row of weeks) {
    const week = Math.max(1, Math.floor(Number(row.week_number)) || 1);
    const entry = byWeek.get(week) || { count: 0, completed: 0 };
    entry.count += Number(row.count) || 0;
    entry.completed += Number(row.completed) || 0;
    byWeek.set(week, entry);
  }
  if (byWeek.size === 0) return 0;

  const declared = Math.max(0, Math.floor(Number(durationWeeks)) || 0);
  const totalWeeks = Math.max(declared, ...byWeek.keys());
  const lastReachedWeek = Math.max(
    0,
    ...[...byWeek].filter(([, entry]) => entry.completed > 0).map(([week]) => week),
  );

  let passed = 0;
  for (let week = 1; week <= lastReachedWeek; week += 1) {
    const entry = byWeek.get(week);
    passed += entry && entry.count > 0 ? entry.completed / entry.count : 1;
  }
  return Math.round((passed / totalWeeks) * 100);
}

/**
 * A program that is OVER. Its progress is 100: a checkbox nobody got round to
 * ticking is not unfinished work once the program has ended, and a bar that
 * reads 35% under a "Completed" badge says the opposite of the badge.
 */
const FINISHED_STATUSES = new Set(["completed", "archived", "closed"]);

/** A program that has NOT STARTED. Nothing has happened, so nothing is done. */
const NOT_STARTED_STATUSES = new Set(["planned", "pending", "template", "draft"]);

/**
 * The progress a program REPORTS: its state first, then its position on the
 * journey while it is running:
 *
 *   completed · archived · closed (or the archive flag) → 100
 *   planned · pending · template · draft                → 0
 *   anything else (active, in_progress, no status)      → weeks held / weeks
 *
 * The program list and the program page both read it from here, so the two can
 * never show different figures.
 */
export function reportedCompletion({ status, isArchived, weeks, durationWeeks }) {
  const state = String(status || "").trim().toLowerCase();
  if (FINISHED_STATUSES.has(state) || isArchived) return 100;
  if (NOT_STARTED_STATUSES.has(state)) return 0;
  return computeJourneyProgress({ weeks, durationWeeks });
}
