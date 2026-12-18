/**
 * CRM project list members — list + add.
 * Thin controller.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { listProjectListMembers } from "@/models/crm/projectListMembers";
import { addListMember } from "@/services/crm/projectListMembers";

export const dynamic = "force-dynamic";

export const GET = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;

  const { listId } = await params;
  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") === "archived" ? "archived" : "active";
  const members = await listProjectListMembers(listId, { status });
  return NextResponse.json({ success: true, members });
});

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "create");
  if (authError) return authError;

  const session = await getSession();
  const { listId } = await params;
  const body = await req.json();

  const out = await addListMember({
    listId,
    person: body || {},
    actor: { cid: session?.cid ?? null, name: session?.name ?? "" },
  });

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true, member: out.member }, { status: out.status });
});
