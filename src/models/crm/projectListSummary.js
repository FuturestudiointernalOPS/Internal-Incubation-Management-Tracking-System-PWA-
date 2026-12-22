/**
 * Meeting point 2 — a person's project contact lists, in one summary per list.
 *
 * OWNER: Intern 2 (prospecting side). CALLED BY: the People list (Intern 1).
 *
 * @typedef {"todo" | "done" | "no_answer" | "declined"} ListStepStatus
 *
 * @typedef {object} ListSummary
 * @property {string} listId
 * @property {string} listName
 * @property {string} projectId
 * @property {string} projectName
 * @property {{ position: number, title: string, status: ListStepStatus } | null} currentStep
 * @property {string | null} lastResponse
 * @property {string | null} nextActionAt   ISO date, e.g. "2026-12-20"
 * @property {string} updatedAt             ISO timestamp
 *
 * Example:
 *   await getListSummariesForContacts(["CID-1", "CID-2"])
 *   // → { "CID-1": [ { listId, listName: "Sponsors 2027", projectId,
 *   //       projectName: "Launch Lab",
 *   //       currentStep: { position: 4, title: "Follow-up", status: "todo" },
 *   //       lastResponse: "Wants a budget proposal by 20 Dec",
 *   //       nextActionAt: "2026-12-20", updatedAt: "2026-12-12T09:40:00Z" } ] }
 *   // A cid on no list is simply absent. Only active members count, whatever
 *   // the list's status. One SQL round trip per call.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";
import { deriveMemberSteps } from "./listStepDerivation";

/** The step statuses the contract allows. */
export const LIST_STEP_STATUSES = Object.freeze(["todo", "done", "no_answer", "declined"]);

function toIsoTs(value) {
  const d = new Date(value || Date.now());
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

function latest(a, b) {
  if (!a) return b || null;
  if (!b) return a;
  return new Date(a) > new Date(b) ? a : b;
}

/**
 * @param {string[]} cids
 * @returns {Promise<Record<string, ListSummary[]>>}
 */
export async function getListSummariesForContacts(cids = []) {
  const list = Array.isArray(cids) ? [...new Set(cids.filter(Boolean))] : [];
  if (list.length === 0) return {};
  await ensureCrmProjectListsSchema();
  const placeholders = list.map(() => "?").join(", ");
  const result = await db.execute({
    sql: `SELECT m.id AS member_id, s.position, s.title, s.status, s.response, s.due_at, s.updated_at, s.created_at,
            m.contact_cid, m.updated_at AS member_updated_at,
            l.id AS list_id, l.name AS list_name, l.project_id,
            p.name AS project_name
          FROM crm_list_members m
          JOIN crm_project_lists l ON l.id = m.list_id
          LEFT JOIN v2_projects p ON p.id = l.project_id
          LEFT JOIN crm_list_member_steps s ON s.member_id = m.id
          WHERE m.contact_cid IN (${placeholders})
            AND m.status = 'active'
          ORDER BY m.contact_cid, l.created_at DESC, s.position ASC`,
    args: list,
  });

  const byContact = {};
  const memberMap = new Map();
  for (const row of result.rows || []) {
    const cid = row.contact_cid;
    if (!byContact[cid]) byContact[cid] = [];
    const key = String(row.member_id);
    if (!memberMap.has(key)) {
      const entry = {
        cid,
        listId: String(row.list_id),
        listName: row.list_name ?? "",
        projectId: String(row.project_id),
        projectName: row.project_name ?? "",
        memberUpdatedAt: row.member_updated_at,
        steps: [],
      };
      memberMap.set(key, entry);
      byContact[cid].push(entry);
    }
    if (row.position != null && row.title != null) {
      memberMap.get(key).steps.push({
        position: Number(row.position),
        title: row.title,
        status: row.status,
        response: row.response,
        due_at: row.due_at,
        updated_at: row.updated_at,
        created_at: row.created_at,
      });
    }
  }

  const out = {};
  for (const [cid, entries] of Object.entries(byContact)) {
    out[cid] = entries.map((e) => {
      const derived = deriveMemberSteps(e.steps);
      return {
        listId: e.listId,
        listName: e.listName,
        projectId: e.projectId,
        projectName: e.projectName,
        currentStep: derived.currentStep,
        lastResponse: derived.lastResponse,
        nextActionAt: derived.nextActionAt,
        updatedAt: toIsoTs(latest(derived.lastTouchedAt, e.memberUpdatedAt)),
      };
    });
  }
  return out;
}

export default { getListSummariesForContacts, LIST_STEP_STATUSES };
