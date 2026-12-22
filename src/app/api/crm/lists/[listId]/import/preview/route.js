/**
 * CRM project list import preview — parse + analyse, no side effects.
 * Thin controller.
 */
import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import { getProjectListWithDetails } from "@/models/crm/projectLists";
import {
  rowsFromSource,
  suggestMapping,
  detectChoiceColumns,
  previewImport,
} from "@/services/crm/listImport";

export const dynamic = "force-dynamic";

const MAX_ROWS = 2000;

export const POST = createHandler(async (req, { params }) => {
  const authError = await requireAuthorization("crm", "create");
  if (authError) return authError;

  const { listId } = await params;
  const body = await req.json().catch(() => ({}));
  const sourceKind = String(body?.sourceKind || "");
  const sourceName = typeof body?.sourceName === "string" ? body.sourceName : "";
  const googleSheetUrl = typeof body?.googleSheetUrl === "string" ? body.googleSheetUrl : "";

  let parsed;
  try {
    parsed = await rowsFromSource({
      kind: sourceKind,
      rows: body?.rows,
      googleSheetUrl,
    });
  } catch (error) {
    const code = error?.code || "crm.projectLists.import.errors.parseFailed";
    const status = code.includes("sheetNotPublic") || code.includes("sheetLinkInvalid") ? 400 : 400;
    return NextResponse.json({ success: false, error: code }, { status });
  }

  const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
  if (rows.length > MAX_ROWS) {
    return NextResponse.json(
      { success: false, error: "crm.projectLists.import.errors.tooManyRows" },
      { status: 400 },
    );
  }

  const list = await getProjectListWithDetails(listId);
  if (!list) {
    return NextResponse.json({ success: false, error: "crm.projectLists.errors.notFound" }, { status: 404 });
  }

  const headers = Array.isArray(parsed.headers) ? parsed.headers : [];
  const rawMapping = body?.mapping;
  const hasMapping =
    rawMapping && typeof rawMapping === "object" && !Array.isArray(rawMapping) && Object.keys(rawMapping).length > 0;
  const mapping = hasMapping ? rawMapping : suggestMapping(headers, list.fields || []);
  const choiceColumns = detectChoiceColumns(rows, headers);

  let preview;
  try {
    preview = await previewImport({ listId, rows, mapping });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error?.code || "crm.projectLists.import.errors.previewFailed" },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    headers,
    rows: rows.slice(0, 20),
    totalRows: rows.length,
    allRows: sourceKind === "google_sheet" ? rows : undefined,
    suggestedMapping: mapping,
    choiceColumns,
    counts: preview.counts,
    details: preview.details,
    sourceName,
  });
});
