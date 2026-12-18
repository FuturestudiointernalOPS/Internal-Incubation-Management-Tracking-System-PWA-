/**
 * Meeting point 4 — CRM search results for organisations and contact lists.
 *
 * OWNER: Intern 2 (prospecting side). CALLED BY: the CRM search (Intern 1).
 *
 * This is the Step 0 placeholder: it returns `[]`, which the search must
 * already handle. Intern 2 replaces the body in Phase 4 and must keep the
 * contract below exactly; a unit test proves it.
 *
 * @typedef {object} ProspectingSearchResult
 * @property {"organisation" | "list"} kind
 * @property {string} id
 * @property {string} label      e.g. "Orange Bénin" or "Sponsors 2027"
 * @property {string} sublabel   e.g. "Company · 3 lists" or "Launch Lab · 50 people"
 * @property {string} href       the page the result opens
 *
 * Example:
 *   await searchProspecting("orange", 5)
 *   // → [ { kind: "organisation", id, label: "Orange Bénin",
 *   //       sublabel: "Company · 3 lists", href: "/staff/crm/organizations/<id>" },
 *   //     { kind: "list", id, label: "Sponsors 2027",
 *   //       sublabel: "Launch Lab · 50 people",
 *   //       href: "/staff/projects/<projectId>?tab=contacts&list=<id>" } ]
 */

/** The result kinds the contract allows. */
export const PROSPECTING_RESULT_KINDS = Object.freeze(["organisation", "list"]);

/**
 * @param {string} query
 * @param {number} [limit=5]
 * @returns {Promise<ProspectingSearchResult[]>}
 */
// eslint-disable-next-line no-unused-vars
export async function searchProspecting(query, limit = 5) {
  return [];
}

export default { searchProspecting, PROSPECTING_RESULT_KINDS };
