import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { listProjectCatalog } from "@/services/projects/catalog";

export const dynamic = "force-dynamic";

/**
 * GET /api/projects/catalog — the "project name" picker of the new-project form.
 *
 * Every open project, the caller's favourites first (the ones they work on
 * most), then the rest by name. Picking one joins it instead of creating a
 * duplicate, so the read asks for the same right as creating: `projects.create`.
 */
export async function GET() {
  try {
    await initDb();
    const capError = await requireAuthorization("projects", "create");
    if (capError) return capError;
    const session = await getSession();
    const projects = await listProjectCatalog(session.cid);
    return NextResponse.json({ success: true, projects });
  } catch (error) {
    console.error("GET /api/projects/catalog error:", error);
    return NextResponse.json({ success: false, error: "errors.somethingWrong" }, { status: 500 });
  }
}
