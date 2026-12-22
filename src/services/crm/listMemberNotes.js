/**
 * CRM list member notes service — no SQL, no HTTP.
 */
import { insertListTimelineEvent } from "@/models/crm/listTimeline";
import { getProjectListWithDetails } from "@/models/crm/projectLists";
import { getProjectListMemberById } from "@/models/crm/projectListMembers";
import { listMemberNotes, insertMemberNote, deleteMemberNote, getMemberNoteById } from "@/models/crm/listMemberNotes";

function cleanText(v) { return typeof v === "string" ? v.trim() : ""; }

function normalizeLinks(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((l) => {
      if (typeof l === "string") return { name: l, url: l };
      return { name: cleanText(l?.name || l?.label || ""), url: cleanText(l?.url || l?.href || "") };
    })
    .filter((l) => l.url || l.name)
    .map((l) => ({ name: l.name || l.url, url: l.url || l.name }));
}

async function resolveMember(listId, memberId) {
  const member = await getProjectListMemberById(memberId);
  if (!member || String(member.list_id) !== String(listId)) {
    return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  }
  const list = await getProjectListWithDetails(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  return { ok: true, member, list };
}

export async function getNotes({ listId, memberId }) {
  const ctx = await resolveMember(listId, memberId);
  if (!ctx.ok) return ctx;
  const notes = await listMemberNotes(memberId);
  return { ok: true, status: 200, notes };
}

export async function addNote({ listId, memberId, body, links, actor }) {
  const ctx = await resolveMember(listId, memberId);
  if (!ctx.ok) return ctx;
  const text = cleanText(body);
  if (!text) return { ok: false, status: 400, error: "crm.projectLists.notes.errors.bodyRequired" };
  const note = await insertMemberNote({
    memberId,
    body: text,
    links: normalizeLinks(links),
    createdBy: actor?.cid ?? null,
  });
  await insertListTimelineEvent({
    cid: ctx.member.contact_cid,
    eventType: "crm_list_note",
    description: "List note added",
    actorCid: actor?.cid ?? null,
    listId,
    metadata: { context_module: "crm_lists", listId, projectId: ctx.list.project_id, memberId, noteId: note?.id },
  });
  return { ok: true, status: 201, note };
}

export async function removeNote({ listId, memberId, noteId }) {
  const ctx = await resolveMember(listId, memberId);
  if (!ctx.ok) return ctx;
  const note = await getMemberNoteById(noteId);
  if (!note || String(note.member_id) !== String(memberId)) {
    return { ok: false, status: 404, error: "crm.projectLists.notes.errors.notFound" };
  }
  await deleteMemberNote(noteId);
  return { ok: true, status: 200 };
}
