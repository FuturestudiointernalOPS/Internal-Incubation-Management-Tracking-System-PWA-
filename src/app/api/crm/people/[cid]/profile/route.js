import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { getPersonProfile } from "@/services/crm/personProfile";

export const dynamic = "force-dynamic";

/**
 * GET /api/crm/people/[cid]/profile?lang=fr → { profile } (contacts.view)
 *
 * The person pop-up's sections in one read. Form answers and payments are
 * `null` for a reader without `runs.view` / `lms.view` (decided in the service).
 */
export const GET = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("contacts", "view");
    if (authError) return authError;

    const { cid } = await params;
    const locale = new URL(req.url).searchParams.get("lang") === "fr" ? "fr" : "en";
    const profile = await getPersonProfile(await getSession(), cid, { locale });
    if (!profile) {
      return NextResponse.json({ success: false, error: "crm.people.contactNotFound" }, { status: 404 });
    }
    return NextResponse.json({ success: true, profile });
  },
);
