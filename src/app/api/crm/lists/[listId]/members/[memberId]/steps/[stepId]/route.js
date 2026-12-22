/**
 * CRM list member step — update.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { updateStep } from "@/services/crm/listMemberSteps";

export const dynamic = "force-dynamic";

export const PATCH = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;
  const session = await getSession();
  const { listId, memberId, stepId } = await params;
  const body = await req.json().catch(() => ({}));
  const out = await updateStep({
    listId,
    memberId,
    stepId,
    patch: body || {},
    actor: { cid: session?.cid ?? null },
  });
  if (!out.ok) return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  return NextResponse.json({ success: true, step: out.step });
});
