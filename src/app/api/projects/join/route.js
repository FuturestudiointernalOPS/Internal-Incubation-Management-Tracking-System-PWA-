import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { joinProject } from "@/services/projects/membership";

export const dynamic = "force-dynamic";

/**
 * POST /api/projects/join { project_id } — join an existing project.
 *
 * The new-project form offers every existing project in its name field; picking
 * one adds the caller as a member instead of creating a duplicate. Only the
 * caller themselves is ever added (the identity comes from the session), and
 * the right asked for is the one that would have created the project.
 */
export async function POST(req) {
  try {
    await initDb();
    const capError = await requireAuthorization("projects", "create");
    if (capError) return capError;
    const session = await getSession();
    const body = await req.json().catch(() => ({}));
    const result = await joinProject({ projectId: body?.project_id, userCid: session.cid });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("POST /api/projects/join error:", error);
    return NextResponse.json({ success: false, error: "errors.somethingWrong" }, { status: 500 });
  }
}
