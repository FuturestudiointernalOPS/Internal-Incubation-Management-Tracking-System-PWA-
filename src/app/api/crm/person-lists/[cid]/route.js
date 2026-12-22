/**
 * CRM person lists (meeting point 1): the lists a person is on, with their
 * steps and notes, read-only. Lives under person-lists (not contacts/) so
 * Intern 1's contacts API folder is left alone.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import { getPersonLists } from "@/services/crm/personLists";

export const dynamic = "force-dynamic";

export const GET = createHandler(async (_req, { params }) => {
  const authError = await requireAuthorization("crm", "view");
  if (authError) return authError;
  const { cid } = await params;
  const lists = await getPersonLists(cid);
  return NextResponse.json({ success: true, lists });
});
