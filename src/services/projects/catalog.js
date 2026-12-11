/**
 * Projects service — the project catalog behind the "project name" picker.
 *
 * Every open project, ranked for ONE reader: their favourites first (the
 * projects they work on most, recent work weighing more), then everything else
 * by name. No SQL here — the rows come from `@/models/projects`.
 */

import { selectProjectCatalogForUser } from "@/models/projects";

/** How many projects may be flagged as favourites at the top of the list. */
export const MAX_FAVORITES = 5;

/** Recent work (last 30 days) counts this many times an older task. */
const RECENT_WEIGHT = 3;

const toNumber = (value) => Number(value) || 0;
const isTrue = (value) => value === true || value === 1 || value === "1" || value === "t" || value === "true";

/** The usage score of one catalog row: recent work weighs more. */
export function usageScore(row) {
  const total = toNumber(row.task_count);
  const recent = toNumber(row.recent_count);
  return total + recent * (RECENT_WEIGHT - 1);
}

/**
 * Rank catalog rows for the picker. Pure, so it is tested on its own.
 *
 * - favourites: the reader's most used projects (score > 0), best first, at
 *   most MAX_FAVORITES; ties go to the most recent activity, then the name;
 * - the rest: alphabetical.
 *
 * @returns {Array<{id, name, status, isMember, favorite, score}>}
 */
export function rankProjectCatalog(rows) {
  const items = (rows || []).map((row) => ({
    id: String(row.id),
    name: row.name || "",
    status: row.status || null,
    isMember: isTrue(row.is_member),
    score: usageScore(row),
    lastActivity: row.last_activity ? new Date(row.last_activity).getTime() : 0,
  }));

  const byName = (first, second) =>
    first.name.localeCompare(second.name, "fr", { sensitivity: "base" });

  const favorites = items
    .filter((item) => item.score > 0)
    .sort((first, second) =>
      second.score - first.score ||
      second.lastActivity - first.lastActivity ||
      byName(first, second),
    )
    .slice(0, MAX_FAVORITES);
  const favoriteIds = new Set(favorites.map((item) => item.id));
  const others = items.filter((item) => !favoriteIds.has(item.id)).sort(byName);

  return [
    ...favorites.map((item) => ({ ...item, favorite: true })),
    ...others.map((item) => ({ ...item, favorite: false })),
  ].map(({ lastActivity: _lastActivity, ...item }) => item);
}

/** The ranked catalog for one reader. */
export async function listProjectCatalog(userCid) {
  const { rows } = await selectProjectCatalogForUser(String(userCid));
  return rankProjectCatalog(rows);
}
