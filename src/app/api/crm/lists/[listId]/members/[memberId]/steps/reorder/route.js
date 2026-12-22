/**
 * CRM list member steps — reorder.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import { reorderSteps, moveStep } from "@/services/crm/listMemberSteps";

export const dynamic = "force-dynamic";

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const { listId, memberId } = await params;
  const body = await req.json().catch(() => ({}));
  const out = body?.stepId && body?.direction
    ? await moveStep({ listId, memberId, stepId: body.stepId, direction: body.direction })
    : await reorderSteps({ listId, memberId, orderedIds: body?.orderedIds || [] });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true, steps: out.steps || [] });
});
