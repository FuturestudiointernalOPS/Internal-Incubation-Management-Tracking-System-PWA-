/**
 * The central People list (SERVICE layer): one row per person, whatever they
 * came through, with where they came from, their contexts and their contact
 * lists. Reusable: the CRM segments ("saved views"), the person pop-up and
 * the export read people through here.
 *
 * Reads only — it never changes identity, contexts or contacts.
 */
import { selectPeoplePage, selectPeople } from "@/models/crm/peopleDirectory";
import { isNextActionDue } from "@/lib/crm/peopleFilters";
import { getOriginCandidatesForContacts } from "@/models/crm/contactOrigins";
import { getContextHistoryRowsForContacts } from "@/models/authorization/contactContexts";
import { getListSummariesForContacts } from "@/models/crm/projectListSummary";
import { attachWhatsappStatus } from "@/services/contacts/whatsappStatus";

export const PEOPLE_PAGE_SIZE = 25;
const MAX_PAGE_SIZE = 100;

/** The earliest origin of one person, or null when nothing records one. */
export function pickEarliestOrigin(candidates) {
  let earliest = null;
  for (const candidate of candidates || []) {
    const at = candidate?.at ? new Date(candidate.at).getTime() : NaN;
    if (Number.isNaN(at)) continue;
    if (!earliest || at < earliest.time) earliest = { time: at, origin: candidate };
  }
  if (!earliest) return null;
  const { kind, label, at, ref_id: refId } = earliest.origin;
  return { kind, label: label || null, at: new Date(at).toISOString(), refId: refId ?? null };
}

/**
 * Context rows → per person, one entry per (kind, context), ordered by start
 * date. The same context recorded by two sources keeps the earliest start,
 * the latest end, and stays open if either is open.
 */
export function buildContextHistory(rows) {
  const byPerson = {};
  for (const row of rows || []) {
    if (!row?.cid || !row.kind) continue;
    const cid = String(row.cid);
    const key = `${row.kind}:${row.context_type}:${row.context_id}`;
    const people = (byPerson[cid] ||= new Map());
    const since = row.since ? new Date(row.since).toISOString() : null;
    const until = row.until ? new Date(row.until).toISOString() : null;
    const current = people.get(key);
    if (!current) {
      people.set(key, {
        kind: row.kind, contextType: row.context_type, contextId: row.context_id != null ? String(row.context_id) : null,
        label: row.label || null, since, until, status: row.status || null,
      });
      continue;
    }
    if (since && (!current.since || since < current.since)) current.since = since;
    if (!until || !current.until) current.until = null;
    else if (until > current.until) current.until = until;
    if (!current.label && row.label) current.label = row.label;
  }
  const history = {};
  for (const [cid, entries] of Object.entries(byPerson)) {
    history[cid] = [...entries.values()].sort((a, b) => (a.since || "9999").localeCompare(b.since || "9999"));
  }
  return history;
}

function groupOrigins(candidates) {
  const byPerson = {};
  for (const candidate of candidates) (byPerson[String(candidate.cid)] ||= []).push(candidate);
  return byPerson;
}

/** Origins, contexts and lists for a set of people, one query per source. */
async function enrich(rows) {
  const cids = rows.map((person) => person.cid);
  const [people, origins, contextRows, lists] = await Promise.all([
    attachWhatsappStatus(rows),
    getOriginCandidatesForContacts(cids),
    getContextHistoryRowsForContacts(cids),
    getListSummariesForContacts(cids),
  ]);
  const originsByPerson = groupOrigins(origins);
  const contexts = buildContextHistory(contextRows);
  return people.map((person) => ({
    cid: person.cid,
    name: person.name,
    email: person.email,
    phone: person.phone || null,
    alternativePhone: person.alternative_phone || null,
    whatsapp: person.whatsapp || null,
    status: person.status || null,
    joinedAt: person.created_at ? new Date(person.created_at).toISOString() : null,
    cameFrom: pickEarliestOrigin(originsByPerson[person.cid]),
    contexts: contexts[person.cid] || [],
    lists: (lists && lists[person.cid]) || [],
  }));
}

/** The cids whose contact list has a next action due in the window. */
async function cidsWithNextActionDue(filters) {
  const everyone = (await selectPeople({ ...filters, nextDue: undefined })).rows || [];
  const lists = await getListSummariesForContacts(everyone.map((person) => person.cid));
  return everyone
    .map((person) => person.cid)
    .filter((cid) => (lists?.[cid] || []).some((list) => isNextActionDue(list.nextActionAt, filters.nextDue)));
}

/**
 * One page of the People list.
 * @returns {Promise<{ people: Array, total: number, page: number, perPage: number }>}
 */
export async function listPeople(filters = {}, { page = 1, perPage = PEOPLE_PAGE_SIZE } = {}) {
  const size = Math.min(Math.max(parseInt(perPage) || PEOPLE_PAGE_SIZE, 1), MAX_PAGE_SIZE);
  const current = Math.max(parseInt(page) || 1, 1);
  const sqlFilters = { ...filters };
  if (filters.nextDue) sqlFilters.cids = await cidsWithNextActionDue(filters);

  const result = await selectPeoplePage(sqlFilters, { perPage: size, offset: (current - 1) * size });
  const rows = result.rows || [];
  const total = rows.length ? parseInt(rows[0].total_count) || 0 : 0;
  return { people: await enrich(rows), total, page: current, perPage: size };
}

/** Every person matching the filters, enriched (saved-view members, export). */
export async function listAllPeople(filters = {}) {
  const sqlFilters = { ...filters };
  if (filters.nextDue) sqlFilters.cids = await cidsWithNextActionDue(filters);
  const rows = (await selectPeople(sqlFilters)).rows || [];
  return enrich(rows);
}
