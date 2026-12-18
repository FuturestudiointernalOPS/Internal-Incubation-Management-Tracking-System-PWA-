/**
 * The CRM home (SERVICE layer) — "what needs doing today, without searching":
 * the figures, the people who arrived this week grouped by where they came
 * from, the latest payments and the latest activity across the CRM. The
 * prospecting block (follow-ups due, active lists) is the meeting point
 * `OverviewProspectingSection` and is not read here.
 *
 * Reads only. Each block follows the right that protects its data: people need
 * `contacts.view`, payments `lms.view`, and the activity is scoped exactly like
 * a person's timeline. A block the reader may not see is `null`.
 */
import { selectPeoplePage } from "@/models/crm/peopleDirectory";
import { listRecentRegistrationsWithContext, sumPaidRegistrationsSince } from "@/models/lms/registrations";
import { toPurchase } from "@/models/lms/journey";
import { listAllPeople } from "@/services/crm/peopleDirectory";
import { listRecentActivity } from "@/services/contacts/timeline";
import { can } from "@/services/authorization/context";

/** "New people this week" means the last seven days, so Monday morning is not empty. */
export const NEW_PEOPLE_WINDOW_DAYS = 7;
export const RECENT_LIMIT = 10;
const GROUP_PREVIEW = 5;

/** The two windows the figures use: the last seven days, and the calendar month (UTC). */
export function overviewWindows(now = new Date()) {
  const newSince = new Date(now.getTime() - NEW_PEOPLE_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  return { newSince: newSince.toISOString(), monthStart: monthStart.toISOString() };
}

/**
 * People → one group per origin kind (the most common first), each with its
 * count and its first people. A person with no recorded origin is "unknown".
 */
export function groupPeopleByOrigin(people) {
  const groups = new Map();
  for (const person of people || []) {
    const kind = person.cameFrom?.kind || "unknown";
    const group = groups.get(kind) || { kind, count: 0, people: [] };
    group.count += 1;
    if (group.people.length < GROUP_PREVIEW) {
      group.people.push({ cid: person.cid, name: person.name || person.email || person.cid, cameFrom: person.cameFrom || null, joinedAt: person.joinedAt || null });
    }
    groups.set(kind, group);
  }
  return [...groups.values()].sort((first, second) => second.count - first.count || first.kind.localeCompare(second.kind));
}

/** One recent registration as the home shows it: the purchase plus who made it. */
function toRecentPayment(row) {
  return { ...toPurchase(row), person: { cid: row.user_cid || null, name: row.full_name || null, email: row.email || null } };
}

async function readPeople(newSince) {
  const [all, newcomers] = await Promise.all([
    selectPeoplePage({}, { perPage: 1, offset: 0 }),
    listAllPeople({ createdSince: newSince }),
  ]);
  return {
    total: parseInt(all.rows?.[0]?.total_count) || 0,
    newThisWeek: newcomers.length,
    groups: groupPeopleByOrigin(newcomers),
  };
}

async function readPayments(monthStart) {
  const [recent, thisMonth] = await Promise.all([
    listRecentRegistrationsWithContext(RECENT_LIMIT),
    sumPaidRegistrationsSince(monthStart),
  ]);
  return {
    recent: recent.map(toRecentPayment),
    thisMonth,
    countThisMonth: thisMonth.reduce((sum, row) => sum + row.count, 0),
  };
}

export async function getCrmOverview(session, { now = new Date() } = {}) {
  const { newSince, monthStart } = overviewWindows(now);
  const [canSeePeople, canSeePayments] = await Promise.all([
    can(session, "contacts", "view"),
    can(session, "lms", "view"),
  ]);
  const [people, payments, activity] = await Promise.all([
    canSeePeople ? readPeople(newSince) : null,
    canSeePayments ? readPayments(monthStart) : null,
    listRecentActivity(session, RECENT_LIMIT),
  ]);

  return {
    windows: { newSince, monthStart, newPeopleDays: NEW_PEOPLE_WINDOW_DAYS },
    figures: {
      people: people ? people.total : null,
      newThisWeek: people ? people.newThisWeek : null,
      paymentsThisMonth: payments ? payments.countThisMonth : null,
      paidThisMonth: payments ? payments.thisMonth : null,
    },
    newPeople: people ? people.groups : null,
    recentPayments: payments ? payments.recent : null,
    recentActivity: activity,
  };
}
