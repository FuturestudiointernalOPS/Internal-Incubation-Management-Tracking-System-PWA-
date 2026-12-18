import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import { requireAuthorization } from "@/models/authorization/index";
import { getSession } from "@/server/auth/session";
import { deleteRun } from "@/services/platform/formRuns";

/**
 * DELETE /api/platform/form-runs?id=X — permanently delete an ARCHIVED call
 * that has no people. 409 when it is not archived or has applicants, payments
 * or a course (the rule lives in the service).
 */
export async function DELETE(req) {
  try {
    await initDb();
    const authError = await requireAuthorization("runs", "delete");
    if (authError) return authError;
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, error: "id is required" }, { status: 400 });

    const session = await getSession();
    const result = await deleteRun({ id, actor: session });
    if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: result.status });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
