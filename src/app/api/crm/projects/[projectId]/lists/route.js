/**
 * CRM project lists (by project) — list + create.
 * Thin controller: auth, request shaping, service/model calls, response.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { listProjectLists } from "@/models/crm/projectLists";
import { createProjectList } from "@/services/crm/projectLists";

export const dynamic = "force-dynamic";

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;

  const { projectId } = await params;
  const result = await listProjectLists(projectId);
  return NextResponse.json({ success: true, lists: result.rows || [] });
});

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "create");
  if (authError) return authError;

  const session = await getSession();
  const { projectId } = await params;
  const body = await req.json();

  const out = await createProjectList({
    projectId,
    name: body?.name,
    description: body?.description,
    steps: body?.steps,
    fields: body?.fields,
    actor: { cid: session?.cid ?? null, name: session?.name ?? "" },
  });

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true, list: out.list }, { status: out.status });
});
