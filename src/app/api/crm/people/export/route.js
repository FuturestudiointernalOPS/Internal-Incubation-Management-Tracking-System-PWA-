import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAuthorization } from "@/models/authorization/index";
import { parsePeopleFilters } from "@/lib/crm/peopleFilters";
import { exportPeople } from "@/services/crm/peopleExport";

export const dynamic = "force-dynamic";

/**
 * POST /api/crm/people/export?<the People list filters>
 *   body { columns: [{ key, label }] } → the .xlsx file (contacts.view)
 *
 * Only the people matching the filters, only the requested columns; the
 * export is written to `audit_log` (`action = 'export'`).
 */
export const POST = createHandler(async (req) => {
  const authError = await requireAuthorization("contacts", "view");
  if (authError) return authError;

  const { searchParams } = new URL(req.url);
  const body = await req.json().catch(() => ({}));
  const session = await getSession();
  const result = await exportPeople(parsePeopleFilters(searchParams), body?.columns, {
    cid: session?.cid ?? null,
    name: session?.name ?? null,
  });
  if (result.error) {
    return NextResponse.json({ success: false, error: result.error }, { status: 400 });
  }
  return new NextResponse(result.body, {
    status: 200,
    headers: { "Content-Type": result.contentType, "Content-Disposition": result.contentDisposition },
  });
});
