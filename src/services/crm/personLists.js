/**
 * Meeting point 1: every list a person is on, with the contract summary plus
 * that person's steps and notes on each list (read-only, for the People pop-up).
 */
import { getListSummariesForContacts } from "@/models/crm/projectListSummary";
import { listActiveMembershipsForContact } from "@/models/crm/projectListMembers";
import { listMemberSteps } from "@/models/crm/listMemberSteps";
import { listMemberNotes } from "@/models/crm/listMemberNotes";

export async function getPersonLists(cid) {
  const summaries = (await getListSummariesForContacts([cid]))[cid] || [];
  if (summaries.length === 0) return [];
  const memberships = await listActiveMembershipsForContact(cid);
  const memberByList = new Map(memberships.map((r) => [String(r.list_id), String(r.member_id)]));
  return Promise.all(
    summaries.map(async (summary) => {
      const memberId = memberByList.get(String(summary.listId)) || null;
      if (!memberId) return { ...summary, memberId, steps: [], notes: [] };
      const [steps, notes] = await Promise.all([listMemberSteps(memberId), listMemberNotes(memberId)]);
      return { ...summary, memberId, steps, notes };
    }),
  );
}

export default { getPersonLists };
