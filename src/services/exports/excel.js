/**
 * AUDITED EXCEL EXPORT — the one helper every CRM export goes through (the
 * People list today; contact lists can call it the same way).
 *
 * Give it the columns (`{ key, label, value(row) }`, in display order) and the
 * rows already filtered by the caller: it writes the `.xlsx` with
 * `write-excel-file` + `objectsToAoa`, records the export in `audit_log` (`recordAudit`)
 * (`action = 'export'`), and returns the bytes and headers to send.
 */
import writeXlsxFile from "write-excel-file/node";
import { objectsToAoa } from "@/lib/spreadsheet";
import { recordAudit } from "@/services/audit/recordAudit";

export const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

/** Columns + rows → the sheet's array of arrays, header row = the column labels. */
export function columnsToAoa(columns, rows) {
  const objects = (rows || []).map((row) =>
    Object.fromEntries(columns.map((column) => [column.key, column.value(row) ?? null])),
  );
  const aoa = objects.length > 0 ? objectsToAoa(objects) : [columns.map((column) => column.key)];
  aoa[0] = columns.map((column) => column.label);
  return aoa;
}

/** A file name safe for a Content-Disposition header, dated. */
export function exportFilename(base, now = new Date()) {
  const safe = String(base || "export").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "export";
  return `${safe}-${now.toISOString().slice(0, 10)}.xlsx`;
}

/**
 * @param {{ sheet: string, filenameBase: string, columns: Array, rows: Array,
 *   actor: { cid?: string, name?: string } | null, entityType: string,
 *   entityId: string, metadata?: object }} input
 * @returns {Promise<{ body: Buffer, contentType: string, contentDisposition: string, count: number }>}
 */
export async function buildAuditedExcelExport({ sheet, filenameBase, columns, rows, actor, entityType, entityId, metadata = {} }) {
  const body = await writeXlsxFile(columnsToAoa(columns, rows), {
    sheet,
    columns: columns.map((column) => ({ width: column.width || 24 })),
  }).toBuffer();
  const filename = exportFilename(filenameBase);

  await recordAudit({
    entityType,
    entityId,
    action: "export",
    userId: actor?.cid,
    userName: actor?.name,
    details: `Exported ${rows.length} row(s) to ${filename}`,
    metadata: { ...metadata, count: rows.length, columns: columns.map((column) => column.key), filename },
  });

  return { body, contentType: XLSX_MIME, contentDisposition: `attachment; filename="${filename}"`, count: rows.length };
}
