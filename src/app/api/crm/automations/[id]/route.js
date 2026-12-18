import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { crmLifecycleAction, crmDeleteAction } from "@/app/api/crm/lifecycleResponse";
import { requireAuthorization } from "@/models/authorization/index";
import { updateCrmAutomationRule, getAutomationExecutionsByRule } from "@/models/crm/intelligence";

export const dynamic = "force-dynamic";

export const GET = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "manage");
    if (authError) return authError;

    const { id } = await params;
    const result = await getAutomationExecutionsByRule(id);
    
    return NextResponse.json({ success: true, executions: result.rows || [] });
  }
);

export const PATCH = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("crm", "manage");
    if (authError) return authError;

    const { id } = await params;
    const body = await req.json();

    const result = await updateCrmAutomationRule(id, body);
    if (!result.rows?.[0]) {
      return NextResponse.json({ success: false, error: "Rule not found." }, { status: 404 });
    }

    return NextResponse.json({ success: true, rule: result.rows[0] });
  }
);

/** POST { action: "archive" | "restore" } — archive or bring back (crm.manage). */
export const POST = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("crm", "manage");
    if (authError) return authError;
    return crmLifecycleAction("automation", req, params);
  }
);

/** DELETE — only an archived record with no history; 409 otherwise (crm.manage). */
export const DELETE = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "manage");
    if (authError) return authError;
    return crmDeleteAction("automation", params);
  }
);
