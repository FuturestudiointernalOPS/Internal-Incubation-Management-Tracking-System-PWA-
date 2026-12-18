import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import { requireAnyAuthorization } from "@/models/authorization/index";
import { getCrmOverview } from "@/services/crm/overview";

export const dynamic = "force-dynamic";

/**
 * GET /api/crm/overview — the CRM home's figures, new people, recent payments
 * and recent activity (crm.view OR contacts.view, like the Overview entry of
 * the sidebar). Each block's own right is decided in the service.
 */
export const GET = createHandler(async () => {
  const authError = await requireAnyAuthorization([
    { module: "crm", capability: "view" },
    { module: "contacts", capability: "view" },
  ]);
  if (authError) return authError;

  const overview = await getCrmOverview(await getSession());
  return NextResponse.json({ success: true, ...overview });
});
