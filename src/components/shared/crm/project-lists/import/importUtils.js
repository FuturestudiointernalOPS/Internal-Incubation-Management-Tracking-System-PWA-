import { readSheet } from "read-excel-file/browser";
import { gridToRows, buildHeaderKeys, isBlankRow } from "@/lib/spreadsheet";
import { parseCSVRows } from "@/lib/csv";

function clean(value) {
  return value == null ? "" : String(value).trim();
}

export async function parseImportFile(file) {
  const name = String(file?.name || "");
  const lower = name.toLowerCase();
  if (lower.endsWith(".csv")) {
    const text = await file.text();
    const grid = parseCSVRows(text);
    return gridToObjects(grid);
  }
  if (lower.endsWith(".xlsx")) {
    const grid = gridToRows(await readSheet(file, 1, { trim: false }));
    return gridToObjects(grid);
  }
  const err = new Error("crm.projectLists.import.errors.fileType");
  err.code = err.message;
  throw err;
}

function gridToObjects(grid) {
  if (!Array.isArray(grid) || grid.length === 0) return { headers: [], rows: [] };
  const rawHeader = Array.isArray(grid[0]) ? grid[0] : [];
  const width = Math.max(rawHeader.length, ...grid.map((r) => (Array.isArray(r) ? r.length : 0)));
  const keys = buildHeaderKeys(rawHeader, width).map((k, i) => {
    const raw = rawHeader[i];
    const text = clean(raw);
    return text || k;
  });
  const rows = [];
  for (let i = 1; i < grid.length; i += 1) {
    const row = Array.isArray(grid[i]) ? grid[i] : [];
    if (isBlankRow(row)) continue;
    const obj = {};
    for (let c = 0; c < width; c += 1) obj[keys[c]] = clean(c < row.length ? row[c] : "");
    rows.push(obj);
  }
  return { headers: keys, rows };
}

export function mappingTargetOptions({ t, fields = [] }) {
  const base = [
    { value: "ignore", label: t("crm.projectLists.import.mapping.ignore") },
    { value: "name", label: t("crm.projectLists.member.name") },
    { value: "email", label: t("crm.projectLists.member.email") },
    { value: "phone", label: t("crm.projectLists.member.phone") },
    { value: "whatsapp", label: t("crm.projectLists.member.whatsapp") },
    { value: "organisation", label: t("crm.projectLists.member.organisation") },
    { value: "jobTitle", label: t("crm.projectLists.member.jobTitle") },
    { value: "description", label: t("crm.projectLists.member.description") },
  ];
  for (const field of fields) {
    base.push({ value: `field:${field.id}`, label: `${field.label}` });
  }
  base.push({ value: "new", label: t("crm.projectLists.import.mapping.newField") });
  return base;
}
