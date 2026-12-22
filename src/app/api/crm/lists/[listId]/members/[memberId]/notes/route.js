/**
 * CRM list member notes — list + add (ScopedNotes-compatible).
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { getNotes, addNote, removeNote } from "@/services/crm/listMemberNotes";

export const dynamic = "force-dynamic";

function toScopedNote(note) {
  if (!note) return note;
  const links = Array.isArray(note.links) ? note.links : [];
  return {
    ...note,
    title: note.title || "Note",
    body: note.body || "",
    attachments: links.map((l) => ({ name: l?.name || l?.url || "", url: l?.url || l?.name || "" })),
    author_name: note.created_by_name || null,
  };
}

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;
  const editError = await requireAuthorization("crm", "edit");
  const canPost = !editError;
  const { listId, memberId } = await params;
  const out = await getNotes({ listId, memberId });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true, notes: (out.notes || []).map(toScopedNote), can_post: canPost });
});

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const session = await getSession();
  const { listId, memberId } = await params;
  const body = await req.json().catch(() => ({}));
  const text = body?.body ?? body?.text ?? "";
  const title = typeof body?.title === "string" && body.title.trim() ? body.title.trim() : "";
  const combined = title ? `${title}\n${String(text || "").trim()}`.trim() : String(text || "").trim();
  const links = Array.isArray(body?.links) ? body.links : (Array.isArray(body?.attachments) ? body.attachments : []);
  const out = await addNote({
    listId,
    memberId,
    body: combined,
    links,
    actor: { cid: session?.cid ?? null },
  });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true, note: toScopedNote(out.note) });
});

export const DELETE = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const { listId, memberId } = await params;
  const body = await req.json().catch(() => ({}));
  const noteId = body?.note_id || body?.noteId;
  if (!noteId) return NextResponse.json({ success: false, error: "crm.projectLists.notes.errors.notFound" }, { status: 400 });
  const out = await removeNote({ listId, memberId, noteId });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true });
});
