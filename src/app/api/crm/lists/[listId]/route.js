/**
 * CRM project list (single) — read, update/archive/restore, delete.
 * Thin controller.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { getProjectListWithDetails } from "@/models/crm/projectLists";
import {
  archiveProjectList,
  restoreProjectList,
  deleteProjectListById,
  updateProjectListDetails,
} from "@/services/crm/projectLists";

export const dynamic = "force-dynamic";

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;

  const { listId } = await params;
  const list = await getProjectListWithDetails(listId);
  if (!list) {
    return NextResponse.json(
      { success: false, error: "crm.projectLists.errors.notFound" },
      { status: 404 },
    );
  }
  return NextResponse.json({ success: true, list });
});

export const PATCH = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "edit");
  if (authError) return authError;

  const session = await getSession();
  const { listId } = await params;
  const body = await req.json();
  const actor = { cid: session?.cid ?? null, name: session?.name ?? "" };

  let out;
  if (body?.action === "archive") {
    out = await archiveProjectList({ listId, actor });
  } else if (body?.action === "restore") {
    out = await restoreProjectList({ listId, actor });
  } else {
    out = await updateProjectListDetails({
      listId,
      name: body?.name,
      description: body?.description,
    });
  }

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true, list: out.list });
});

export const DELETE = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "delete");
  if (authError) return authError;

  const session = await getSession();
  const { listId } = await params;
  const out = await deleteProjectListById({
    listId,
    actor: { cid: session?.cid ?? null, name: session?.name ?? "" },
  });

  if (!out.ok) {
    return NextResponse.json({ success: false, error: out.error }, { status: out.status });
  }
  return NextResponse.json({ success: true });
});
