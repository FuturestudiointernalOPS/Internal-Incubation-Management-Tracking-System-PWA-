/**
 * CRM project list member (single) — update, restore, remove-from-list.
 * Thin controller.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import {
  removeListMember,
  restoreListMember,
  updateListMember,
} from "@/services/crm/projectListMembers";

export const dynamic = "force-dynamic";

export const PATCH = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;

  const { listId, memberId } = await params;
  const body = await req.json();

  const out =
    body?.action === "restore"
      ? await restoreListMember({ listId, memberId })
      : await updateListMember({ listId, memberId, patch: body || {} });

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true, member: out.member });
});

export const DELETE = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;

  const { listId, memberId } = await params;
  const out = await removeListMember({ listId, memberId });

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true, member: out.member });
});
