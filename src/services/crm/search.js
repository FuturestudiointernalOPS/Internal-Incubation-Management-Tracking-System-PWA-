import { can } from "@/services/authorization/context";
import { searchCrmOrganizations } from "@/models/crm/organizations";
import {
  searchCrmPeople,
  searchCrmLeads,
  searchCrmOpportunities,
} from "@/models/crm/search";
import { searchProspecting } from "@/models/crm/prospectingSearch";

/**
 * CRM — global search (DECISION layer).
 *
 * People, organizations, contact lists, leads and opportunities, five results
 * each. Organisations and lists also come from the prospecting search (meeting
 * point 4, `searchProspecting`): its organisations join the organizations group
 * (deduplicated by id) and its lists make the lists group. A failing or empty
 * prospecting answer never breaks the search. A short query returns nothing (no
 * accidental full-table read).
 *
 * People are a distinct domain: their results are only included when the caller
 * holds `contacts.view`, the same right the person record requires. The rest of
 * the CRM follows `crm.view`, which the route enforces.
 */

export const CRM_SEARCH_MIN_LENGTH = 2;
export const CRM_SEARCH_GROUP_LIMIT = 5;

const emptyGroups = () => ({
  people: [],
  organizations: [],
  lists: [],
  leads: [],
  opportunities: [],
});

/** The prospecting answer, or [] when it fails: the rest of the search still answers. */
async function prospectingResults(query) {
  try {
    const results = await searchProspecting(query, CRM_SEARCH_GROUP_LIMIT);
    return Array.isArray(results) ? results : [];
  } catch (error) {
    console.warn("[crm/search] prospecting search skipped:", error.message);
    return [];
  }
}

/**
 * Merge the prospecting results into the CRM groups: organisations not already
 * found join `organizations`, lists make `lists`. Each keeps its own `href`.
 */
export function mergeProspecting(organizations, prospecting) {
  const known = new Set(organizations.map((organization) => String(organization.id)));
  const extraOrganizations = [];
  const lists = [];
  for (const item of prospecting) {
    if (!item || item.id == null) continue;
    const entry = { id: item.id, name: item.label, subtitle: item.sublabel || null, href: item.href || null };
    if (item.kind === "list") lists.push(entry);
    else if (item.kind === "organisation" && !known.has(String(item.id))) {
      known.add(String(item.id));
      extraOrganizations.push(entry);
    }
  }
  return { organizations: [...organizations, ...extraOrganizations], lists };
}

export async function searchCrm(session, rawQuery) {
  const query = String(rawQuery ?? "").trim();

  if (query.length < CRM_SEARCH_MIN_LENGTH) {
    return { query, canSeePeople: false, groups: emptyGroups() };
  }

  const canSeePeople = await can(session, "contacts", "view");

  const [people, organizations, leads, opportunities, prospecting] = await Promise.all([
    canSeePeople ? searchCrmPeople(query, CRM_SEARCH_GROUP_LIMIT) : Promise.resolve({ rows: [] }),
    searchCrmOrganizations(query, CRM_SEARCH_GROUP_LIMIT),
    searchCrmLeads(query, CRM_SEARCH_GROUP_LIMIT),
    searchCrmOpportunities(query, CRM_SEARCH_GROUP_LIMIT),
    prospectingResults(query),
  ]);
  const merged = mergeProspecting(organizations.rows ?? [], prospecting);

  return {
    query,
    canSeePeople,
    groups: {
      people: people.rows ?? [],
      organizations: merged.organizations,
      lists: merged.lists,
      leads: leads.rows ?? [],
      opportunities: opportunities.rows ?? [],
    },
  };
}
