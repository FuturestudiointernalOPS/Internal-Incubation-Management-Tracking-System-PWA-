import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { listPeople } from "@/services/crm/peopleDirectory";
import { parsePeopleFilters } from "@/lib/crm/peopleFilters";
import { selectPeopleFilterOptions } from "@/models/crm/peopleDirectory";
import { addPerson } from "@/services/crm/addPerson";

export const dynamic = "force-dynamic";

/**
 * The central People list.
 *
 * GET  /api/crm/people?page=&perPage=&q=&runId=&notSelected=1&programId=&context=&nextDue=week
 *        → { people, total, page, perPage }                         (contacts.view)
 * GET  /api/crm/people?options=1 → { runs, programs } for the filter bar (contacts.view)
 * POST /api/crm/people { name, email, phone, whatsapp, organisation, jobTitle,
 *        description, howWeMet, confirmLinkTo? } → { status, cid, … } (contacts.create)
 *        status: created | exists | phone_match | linked | conflict
 */
export const GET = createHandler(
  async (req) => {
    const authError = await requireAuthorization("contacts", "view");
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    if (searchParams.get("options") === "1") {
      return NextResponse.json({ success: true, ...(await selectPeopleFilterOptions()) });
    }
    const result = await listPeople(parsePeopleFilters(searchParams), {
      page: searchParams.get("page"),
      perPage: searchParams.get("perPage"),
    });
    return NextResponse.json({ success: true, ...result });
  },
);

export const POST = createHandler(
  async (req) => {
    const authError = await requireAuthorization("contacts", "create");
    if (authError) return authError;

    const body = await req.json().catch(() => ({}));
    const session = await getSession();
    const result = await addPerson(body, { actorCid: session?.cid ?? null, confirmLinkTo: body?.confirmLinkTo ?? null });
    if (result.status === "invalid") {
      return NextResponse.json({ success: false, error: result.error }, { status: 400 });
    }
    return NextResponse.json({ success: true, ...result });
  },
);
