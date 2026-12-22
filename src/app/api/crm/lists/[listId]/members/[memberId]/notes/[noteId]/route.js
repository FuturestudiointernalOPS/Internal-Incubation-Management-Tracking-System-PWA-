/**
 * CRM list member note — delete.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import { removeNote } from "@/services/crm/listMemberNotes";

export const dynamic = "force-dynamic";

export const DELETE = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const { listId, memberId, noteId } = await params;
  const out = await removeNote({ listId, memberId, noteId });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true });
});
