/**
 * CONTACT TIMELINE — the read/add use-cases.
 *
 * A contact's timeline is readable by internal roles, but a participant or
 * founder may only read their OWN; a program manager sees the non-program events
 * plus the events of the programs they run. New events are always authored by
 * the caller. Those decisions live here; the capability gates and the envelope
 * stay on the route. Reads and writes go through `@/models/contacts`; nothing
 * here runs SQL.
 *
 * See docs/LAYER_SPLIT.md.
 */

import {
  getProgramIdsForPm,
} from "@/models/contacts/programMembership";
import { isProgramManagerProfileSession } from "@/services/authorization/programManagement";
import { can } from "@/services/authorization/context";
import {
  getContactTimelineEvents,
  getRecentTimelineEvents,
  getTimelineContactIdentity,
  createContactTimelineEvent,
} from "@/models/contacts/timeline";

import { isMemberSurfaceRole } from "@/lib/identity";

/**
 * Which right opens which timeline domain. Every event carries the module it
 * came from; the reader only receives the modules they may actually see, so a
 * domain never leaks into another's history.
 */
const TIMELINE_MODULE_RIGHTS = {
  contacts:       ["contacts", "view"],
  crm:            ["crm", "view"],
  // Project contact lists (steps, responses, meeting notes) are CRM work.
  crm_lists:      ["crm", "view"],
  programs:       ["programs", "view"],
  // Program groups are part of the program's history, not a module of their own.
  groups:         ["programs", "view"],
  ventures:       ["ventures", "view"],
  investors:      ["investor", "view"],
  communications: ["messaging", "view"],
  // A form submission is run data — and the CRM is deliberately separate from
  // forms and submissions, so this never follows from a CRM grant.
  forms:          ["runs", "view"],
  system:         ["contacts", "view"],
  automation:     ["contacts", "view"],
};

/** The domains this internal reader may see, from the rights they hold. */
async function visibleTimelineModules(session) {
  const entries = Object.entries(TIMELINE_MODULE_RIGHTS);
  const decisions = await Promise.all(
    entries.map(([, [moduleKey, capability]]) => can(session, moduleKey, capability)),
  );
  return entries.filter((_, index) => decisions[index]).map(([moduleName]) => moduleName);
}

/** Whether this caller may read this contact's timeline (own-record for members). */
export function mayReadContactTimeline(session, cid) {
  if (isMemberSurfaceRole(session.role)) {
    return session.cid === cid;
  }
  return true;
}

/** What this reader may see of any timeline: CRM events, domains, programmes. */
async function timelineScope(session) {
  // Program managers: scope events to non-program modules + their programs.
  let pmProgramIds;
  if (await isProgramManagerProfileSession(session)) {
    const programsResult = await getProgramIdsForPm(session.cid);
    pmProgramIds = programsResult.rows.map((row) => row.id);
  }

  // The CRM events on this shared timeline are CRM data: a reader without
  // `crm.view` never sees them.
  const includeCrm = await can(session, "crm", "view");

  // A personal identity reads only its own record (`mayReadContactTimeline`),
  // and every event there is about them: its timeline keeps its existing rules.
  // Every OTHER reader gets the per-domain filter — a CRM operator without the
  // programme right does not read programme events, and a programme actor without
  // the CRM right does not read CRM events.
  const visibleModules = isMemberSurfaceRole(session.role)
    ? null
    : await visibleTimelineModules(session);

  return { pmProgramIds, includeCrm, visibleModules };
}

/** The scoped timeline plus the contact's identity. */
export async function listContactTimeline(session, cid, { moduleFilter, typeFilter, limit, offset }) {
  const scope = await timelineScope(session);
  const result = await getContactTimelineEvents(cid, {
    moduleFilter,
    typeFilter,
    limit,
    offset,
    ...scope,
  });
  const contactResult = await getTimelineContactIdentity(cid);

  return {
    contact: contactResult.rows[0] || null,
    events: result.rows,
    total: result.rows.length,
  };
}

/** Append a timeline event authored by the caller. */
export async function addContactTimelineEvent({ cid, eventType, description, actorCid, metadata }) {
  const result = await createContactTimelineEvent(cid, eventType, description, actorCid, metadata);
  return result.rows[0];
}

/**
 * The latest events across every person (the CRM home's Recent activity), in
 * exactly the scope this reader has on a single person's timeline. Never for a
 * personal identity: it reads only its own record.
 */
export async function listRecentActivity(session, limit = 10) {
  if (isMemberSurfaceRole(session.role)) return [];
  const result = await getRecentTimelineEvents({ ...(await timelineScope(session)), limit });
  return result.rows || [];
}
