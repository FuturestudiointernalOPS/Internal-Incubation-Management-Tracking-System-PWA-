import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { crmLifecycleAction, crmDeleteAction } from "@/app/api/crm/lifecycleResponse";
import { getSession } from "@/server/auth/session";
import {
  requireAuthorization,
  getAuthorizationContext,
  authorize,
} from "@/models/authorization/index";
import { getCrmLeadById, updateCrmLead } from "@/models/crm/leads";
import { ensureCrmNextActionColumns } from "@/models/crm/schema";
import { addContactTimelineEvent } from "@/services/contacts/timeline";
import {
  touchesNextAction,
  planNextActionWrite,
  nextActionTimelineEvent,
} from "@/services/crm/nextAction";

export const dynamic = "force-dynamic";

export const GET = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "view");
    if (authError) return authError;

    const { id } = await params;
    const result = await getCrmLeadById(id);

    const lead = result.rows?.[0];
    if (!lead) {
      return NextResponse.json(
        { success: false, error: "crm.leads.notFound" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, lead });
  }
);

export const PATCH = createHandler(
  async (req, { params }) => {
    const { id } = await params;
    const body = await req.json();
    const session = await getSession();

    // Differentiate between generic edit and assignment
    const isAssignment = Object.keys(body).length === 1 && body.owner_cid !== undefined;

    // Literal guards on purpose: the route-catalog contract scans for
    // requireAuthorization("crm", "…") literals, and a capability held in a
    // variable would hide crm.assign from that floor check.
    const authError = isAssignment
      ? await requireAuthorization("crm", "assign")
      : await requireAuthorization("crm", "edit");
    if (authError) return authError;

    const existing = await getCrmLeadById(id);
    const existingLead = existing.rows?.[0];
    
    if (!existingLead) {
      return NextResponse.json(
        { success: false, error: "crm.leads.notFound" },
        { status: 404 }
      );
    }

    // Next action — the record owner alone may set it, unless the caller holds
    // `crm.next_action_any` (the support/repair exception). The decision and its
    // validation live in the service, like every other rule.
    const plan = touchesNextAction(body)
      ? planNextActionWrite({
          body,
          existing: existingLead,
          session,
          canSetAny: authorize(
            await getAuthorizationContext(session),
            "crm",
            "next_action_any",
          ),
        })
      : null;
    if (plan?.error) {
      return NextResponse.json(
        { success: false, error: plan.error },
        { status: plan.status },
      );
    }
    const updates = plan ? { ...body, ...plan.updates } : body;

    if (plan) await ensureCrmNextActionColumns();

    const result = await updateCrmLead(id, updates);
    const updatedLead = result.rows?.[0];

    if (plan && updatedLead?.contact_cid) {
      await addContactTimelineEvent({
        cid: updatedLead.contact_cid,
        eventType: "next_action_set",
        description: nextActionTimelineEvent(plan),
        actorCid: session?.cid ?? null,
        metadata: { lead_id: id, due: plan.updates.next_action_due ?? null },
      });
    }

    // Log meaningful changes to the timeline if attached to a person
    if (updatedLead) {
      if (updatedLead.contact_cid) {
        if (body.status && body.status !== existingLead.status) {
          await addContactTimelineEvent({
            cid: updatedLead.contact_cid,
            eventType: "lead_status_changed",
            description: `Lead status changed to ${body.status}`,
            actorCid: session?.cid ?? null,
            metadata: { lead_id: id, old: existingLead.status, new: body.status },
          });
        }
        if (body.owner_cid && body.owner_cid !== existingLead.owner_cid) {
          await addContactTimelineEvent({
            cid: updatedLead.contact_cid,
            eventType: "lead_assigned",
            description: `Lead reassigned`,
            actorCid: session?.cid ?? null,
            metadata: { lead_id: id, new_owner: body.owner_cid },
          });
        }
      }

      // -------------------------------------------------------------------------
      // Phase 5 Intelligence: Automation Triggers & Score History
      // -------------------------------------------------------------------------
      const ctx = { ...updatedLead, entity_type: 'lead' };
      const eventIdBase = `evt_lead_${id}_${Date.now()}`;

      // Score History
      if (body.score !== undefined && body.score !== existingLead.score) {
        const { addLeadScoreHistory } = await import("@/models/crm/intelligence");
        await addLeadScoreHistory({
          leadId: id,
          oldScore: existingLead.score || 0,
          newScore: body.score,
          reason: body.qualification_reason || "Score updated manually",
          triggerEvent: "manual",
          createdBy: session?.cid
        });
        
        const { fireCrmEvent } = await import("@/services/crm/automationEngine");
        await fireCrmEvent("lead.score_changed", ctx, `${eventIdBase}_score`, session);
      }

      // Qualification
      if (body.qualification_state && body.qualification_state !== existingLead.qualification_state) {
        const { fireCrmEvent } = await import("@/services/crm/automationEngine");
        await fireCrmEvent(
          body.qualification_state === 'qualified' ? "lead.qualified" : 
          body.qualification_state === 'unqualified' ? "lead.disqualified" : 
          "lead.qualification_changed", 
          ctx, 
          `${eventIdBase}_qual`, 
          session
        );
      }

      // Assignment
      if (body.owner_cid && body.owner_cid !== existingLead.owner_cid) {
        const { fireCrmEvent } = await import("@/services/crm/automationEngine");
        await fireCrmEvent("lead.assigned", ctx, `${eventIdBase}_assign`, session);
      }
    }

    return NextResponse.json({ success: true, lead: updatedLead });
  }
);

/** POST { action: "archive" | "restore" } — archive or bring back (crm.edit). */
export const POST = createHandler(
  async (req, { params }) => {
    const authError = await requireAuthorization("crm", "edit");
    if (authError) return authError;
    return crmLifecycleAction("lead", req, params);
  }
);

/** DELETE — only an archived record with no history; 409 otherwise (crm.delete). */
export const DELETE = createHandler(
  async (_req, { params }) => {
    const authError = await requireAuthorization("crm", "delete");
    if (authError) return authError;
    return crmDeleteAction("lead", params);
  }
);
