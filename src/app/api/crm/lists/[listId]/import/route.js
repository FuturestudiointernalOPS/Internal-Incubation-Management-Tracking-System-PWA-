/**
 * CRM project list import — execute + history.
 * Thin controller.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { listProjectListImports } from "@/models/crm/projectListImports";
import { executeImport } from "@/services/crm/listImport";

export const dynamic = "force-dynamic";

const MAX_ROWS = 2000;

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;

  const { listId } = await params;
  const imports = await listProjectListImports(listId);
  return NextResponse.json({ success: true, imports });
});

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "create");
  if (authError) return authError;

  const session = await getSession();
  const { listId } = await params;
  const body = await req.json().catch(() => ({}));

  const rows = Array.isArray(body?.rows) ? body.rows : [];
  if (rows.length > MAX_ROWS) {
    return NextResponse.json(
      { success: false, error: "crm.projectLists.import.errors.tooManyRows" },
      { status: 400 },
    );
  }

  try {
    const out = await executeImport({
      listId,
      sourceKind: String(body?.sourceKind || ""),
      sourceName: typeof body?.sourceName === "string" ? body.sourceName : "",
      rows,
      mapping: body?.mapping && typeof body.mapping === "object" ? body.mapping : {},
      actor: { cid: session?.cid ?? null, name: session?.name ?? "" },
    });
    return NextResponse.json({ success: true, ...out });
  } catch (error) {
    const code = error?.code || "crm.projectLists.import.errors.importFailed";
    const status = code === "crm.projectLists.errors.notFound" ? 404 : 400;
    return NextResponse.json({ success: false, error: code }, { status });
  }
});
