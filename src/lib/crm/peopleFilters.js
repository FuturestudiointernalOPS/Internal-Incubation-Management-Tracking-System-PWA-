/**
 * People-list filters — pure helpers shared by the People screen and the
 * people directory service, so both read a view the same way:
 *
 *   q            free text (name, email, phone)
 *   runId        applied through that call
 *   notSelected  their submission was rejected ("not selected")
 *   programId    enrolled in that programme
 *   context      participant | facilitator | learner | founder
 *   nextDue      "week": a contact-list next action due within 7 days (overdue included)
 *
 * A saved view is a CRM segment with entity_type "person" whose conditions
 * are these filters ({ field, operator: "equals", value }).
 */

export const PEOPLE_CONTEXTS = ["participant", "facilitator", "learner", "founder"];
// The filters a People view (and a saved view's conditions) can carry.
export const PEOPLE_FILTER_FIELDS = ["q", "runId", "notSelected", "programId", "context", "nextDue"];
const NEXT_DUE_WINDOWS = ["week"];

/** The People filters from query parameters (or any `get(name)` source). */
export function parsePeopleFilters(params) {
  const read = (name) => {
    const value = typeof params?.get === "function" ? params.get(name) : params?.[name];
    return value == null ? "" : String(value).trim();
  };
  const filters = {};
  if (read("q")) filters.q = read("q").slice(0, 120);
  if (/^\d+$/.test(read("runId"))) filters.runId = parseInt(read("runId"));
  if (["1", "true"].includes(read("notSelected"))) filters.notSelected = true;
  if (read("programId")) filters.programId = read("programId");
  if (PEOPLE_CONTEXTS.includes(read("context"))) filters.context = read("context");
  if (NEXT_DUE_WINDOWS.includes(read("nextDue"))) filters.nextDue = read("nextDue");
  return filters;
}

/** A saved view is a CRM segment (entity_type "person"): filters ⇄ conditions. */
export function conditionsFromFilters(filters) {
  return PEOPLE_FILTER_FIELDS.filter((field) => field !== "q" && filters[field] !== undefined && filters[field] !== "")
    .map((field) => ({ field, operator: "equals", value: filters[field] }));
}

export function filtersFromConditions(conditions) {
  const values = {};
  for (const condition of conditions || []) {
    if (condition?.operator === "equals" && PEOPLE_FILTER_FIELDS.includes(condition.field)) values[condition.field] = condition.value;
  }
  return parsePeopleFilters(values);
}


/** Query string for GET /api/crm/people. */
export function peopleQueryString(filters, page, perPage) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters || {})) {
    if (value === undefined || value === null || value === "" || value === false) continue;
    params.set(key, value === true ? "1" : String(value));
  }
  if (page) params.set("page", String(page));
  if (perPage) params.set("perPage", String(perPage));
  return params.toString();
}

/** Is a list's next action due within the window (today included, overdue included)? */
export function isNextActionDue(nextActionAt, window, now = new Date()) {
  if (!nextActionAt || window !== "week") return false;
  const due = new Date(nextActionAt);
  if (Number.isNaN(due.getTime())) return false;
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  end.setDate(end.getDate() + 7);
  return due.getTime() <= end.getTime();
}

