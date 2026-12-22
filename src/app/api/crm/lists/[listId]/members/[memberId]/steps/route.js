/**
 * CRM list member steps — list + add.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { getMemberStepsBundle, addStep } from "@/services/crm/listMemberSteps";
import { getNotes } from "@/services/crm/listMemberNotes";

export const dynamic = "force-dynamic";

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;
  const { listId, memberId } = await params;
  const out = await getMemberStepsBundle({ listId, memberId });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  const notes = await getNotes({ listId, memberId });
  return NextResponse.json({ success: true, member: out.member, list: out.list, steps: out.steps, notes: notes.notes || [] });
});

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const session = await getSession();
  const { listId, memberId } = await params;
  const body = await req.json().catch(() => ({}));
  const out = await addStep({
    listId,
    memberId,
    title: body?.title,
    description: body?.description,
    kind: body?.kind,
    position: body?.position,
    actor: { cid: session?.cid ?? null },
  });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true, step: out.step }, { status: out.status });
});
