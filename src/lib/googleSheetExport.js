/**
 * Google Sheet export-link helper for CRM list import.
 * Parses/validates a public Google Sheets URL and fetches it as xlsx.
 * No DB, no UI.
 */
import { readSheet } from "read-excel-file/node";
import { buildHeaderKeys, gridToObjects, gridToRows, gridWidth } from "./spreadsheet";

const SHEET_HOST = "docs.google.com";
const MAX_BYTES = 10 * 1024 * 1024;
const TIMEOUT_MS = 20000;

function bad(key) {
  const err = new Error(key);
  err.code = key;
  return err;
}

export function parseGoogleSheetUrl(input) {
  const raw = typeof input === "string" ? input.trim() : "";
  if (!raw) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname.toLowerCase() !== SHEET_HOST) return null;
  const match = url.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!match) return null;
  const gidParam = url.searchParams.get("gid") || (url.hash.match(/gid=([0-9]+)/) || [])[1] || null;
  const gid = gidParam && /^[0-9]+$/.test(gidParam) ? gidParam : null;
  return { sheetId: match[1], gid };
}

function looksLikeSpreadsheet(contentType, buffer) {
  const type = String(contentType || "").toLowerCase();
  if (type.includes("text/html")) return false;
  if (type.includes("spreadsheet") || type.includes("application/vnd") || type.includes("application/octet-stream")) {
    return true;
  }
  // XLSX/zip files start with "PK"
  return buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b;
}

export async function fetchGoogleSheetXlsx(url) {
  const parsed = parseGoogleSheetUrl(url);
  if (!parsed) throw bad("crm.projectLists.import.errors.sheetLinkInvalid");

  const exportUrl = new URL(`https://${SHEET_HOST}/spreadsheets/d/${parsed.sheetId}/export`);
  exportUrl.searchParams.set("format", "xlsx");
  if (parsed.gid) exportUrl.searchParams.set("gid", parsed.gid);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response;
  try {
    response = await fetch(exportUrl.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "user-agent": "ImpactOS-CRM-Import/1.0" },
    });
  } catch (error) {
    if (error?.name === "AbortError") throw bad("crm.projectLists.import.errors.sheetLinkInvalid");
    throw bad("crm.projectLists.import.errors.sheetNotPublic");
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) throw bad("crm.projectLists.import.errors.sheetNotPublic");

  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength > MAX_BYTES) throw bad("crm.projectLists.import.errors.sheetTooLarge");

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length > MAX_BYTES) throw bad("crm.projectLists.import.errors.sheetTooLarge");

  const contentType = response.headers.get("content-type") || "";
  if (!looksLikeSpreadsheet(contentType, buffer)) {
    throw bad("crm.projectLists.import.errors.sheetNotPublic");
  }
  return buffer;
}

export async function parseGoogleSheetRows(url) {
  const buffer = await fetchGoogleSheetXlsx(url);
  const grid = gridToRows(await readSheet(buffer, 1, { trim: false }));
  if (grid.length === 0) return { headers: [], rows: [] };
  // Same keys (duplicate headers suffixed) and blank-row rule as every other reader.
  const headers = buildHeaderKeys(grid[0], gridWidth(grid));
  const rows = gridToObjects(grid).map((row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value == null ? "" : String(value).trim()])),
  );
  return { headers, rows };
}
