/**
 * Meeting point 2 — a person's project contact lists, in one summary per list.
 *
 * OWNER: Intern 2 (prospecting side). CALLED BY: the People list (Intern 1).
 *
 * This is the Step 0 placeholder: it returns `{}` (nobody is on a list yet),
 * which every caller must already handle. Intern 2 replaces the body in
 * Phase 3 and must keep the contract below exactly; a unit test proves it.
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
 *   // A cid on no list is simply absent.
 */

/** The step statuses the contract allows. */
export const LIST_STEP_STATUSES = Object.freeze(["todo", "done", "no_answer", "declined"]);

/**
 * @param {string[]} cids
 * @returns {Promise<Record<string, ListSummary[]>>}
 */
// eslint-disable-next-line no-unused-vars
export async function getListSummariesForContacts(cids = []) {
  return {};
}

export default { getListSummariesForContacts, LIST_STEP_STATUSES };
