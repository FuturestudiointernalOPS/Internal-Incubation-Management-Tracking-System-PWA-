/**
 * Shared controller step for the CRM `[id]` routes' archive / restore / delete.
 *
 * Each route keeps its own `requireAuthorization(...)` (the right differs per
 * record type) and then hands over here:
 *
 *   POST   /api/crm/<kind>/[id]  { action: "archive" | "restore" }
 *   DELETE /api/crm/<kind>/[id]  → only an archived record without history (409 otherwise)
 */
import { NextResponse } from "next/server";
import { getSession } from "@/server/auth/session";
import { changeCrmRecordLifecycle, deleteCrmRecord } from "@/services/crm/recordLifecycle";

function toResponse(result) {
  if (result.ok) return NextResponse.json({ success: true });
  return NextResponse.json({ success: false, error: result.error }, { status: result.status });
}

export async function crmLifecycleAction(kind, req, params) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return toResponse(await changeCrmRecordLifecycle(kind, id, body?.action, await getSession()));
}

export async function crmDeleteAction(kind, params) {
  const { id } = await params;
  return toResponse(await deleteCrmRecord(kind, id, await getSession()));
}
