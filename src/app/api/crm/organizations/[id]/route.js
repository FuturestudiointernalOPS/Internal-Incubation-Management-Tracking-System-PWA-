import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { crmLifecycleAction, crmDeleteAction } from "@/app/api/crm/lifecycleResponse";
import { requireAuthorization } from "@/models/authorization/index";
import {
  getCrmOrganizationById,
  updateCrmOrganization,
} from "@/models/crm/organizations";
import { getCrmOrganizationContacts } from "@/models/crm/relationships";

export const dynamic = "force-dynamic";

/**
 * CRM Organization — single record
 *
 * GET    /api/crm/organizations/[id]   — fetch org + its people (crm.view)
 * PATCH  /api/crm/organizations/[id]  — update mutable fields (crm.edit)
 * POST   /api/crm/organizations/[id]  — { action: archive | restore } (crm.edit)
 * DELETE /api/crm/organizations/[id]  — permanent, archived and unused only (crm.delete)
 */

export const GET = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "view");
    if (authError) return authError;

    const { id } = await params;

    const [orgResult, contactsResult] = await Promise.all([
      getCrmOrganizationById(id),
      getCrmOrganizationContacts(id),
    ]);

    const org = orgResult.rows?.[0] ?? null;
    if (!org) {
      return NextResponse.json(
        { success: false, error: "crm.organizations.notFound" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      organization: org,
      contacts: contactsResult.rows,
    });
  },
);

export const PATCH = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("crm", "edit");
    if (authError) return authError;

    const { id } = await params;
    const body = await req.json();

    // Validate org exists before attempting update
    const check = await getCrmOrganizationById(id);
    if (!check.rows?.[0]) {
      return NextResponse.json(
        { success: false, error: "crm.organizations.notFound" },
        { status: 404 },
      );
    }

    const result = await updateCrmOrganization(id, {
      name:        body.name,
      type:        body.type,
      website:     body.website,
      industry:    body.industry,
      description: body.description,
      owner_cid:   body.owner_cid,
    });

    return NextResponse.json({
      success: true,
      organization: result.rows?.[0] ?? null,
    });
  },
);

/** POST { action: "archive" | "restore" } — archive or bring back (crm.edit). */
export const POST = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("crm", "edit");
    if (authError) return authError;
    return crmLifecycleAction("organization", req, params);
  }
);

/** DELETE — only an archived record with no history; 409 otherwise (crm.delete). */
export const DELETE = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "delete");
    if (authError) return authError;
    return crmDeleteAction("organization", params);
  }
);
