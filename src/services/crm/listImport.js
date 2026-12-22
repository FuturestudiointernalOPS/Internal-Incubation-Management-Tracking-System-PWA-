/**
 * CRM project list import service — parse, analyse, save.
 * No SQL, no HTTP. Reuses projectListMembers identity resolution.
 */
import { parseGoogleSheetRows } from "@/lib/googleSheetExport";
import { getProjectListWithDetails, insertProjectListFields } from "@/models/crm/projectLists";
import { insertProjectListImport, updateProjectListImport } from "@/models/crm/projectListImports";
import { insertProjectListMember, updateProjectListMember } from "@/models/crm/projectListMembers";
import { resolveListPerson, personDedupKey } from "./projectListMembers";

const MAX_ROWS = 2000;
const MAX_CHOICE_DISTINCT = 10;

const TARGETS = [
  "name",
  "email",
  "phone",
  "whatsapp",
  "organisation",
  "jobTitle",
  "description",
];

const HEADER_HINTS = {
  name: ["name", "nom", "full name", "nom complet", "contact", "person", "personne"],
  email: ["email", "e-mail", "mail", "courriel", "adresse mail"],
  phone: ["phone", "telephone", "téléphone", "tel", "mobile", "numero", "numéro"],
  whatsapp: ["whatsapp", "whats app", "wa"],
  organisation: ["organisation", "organization", "company", "entreprise", "societe", "société", "org"],
  jobTitle: ["job", "title", "poste", "fonction", "role", "titre", "position"],
  description: ["description", "note", "notes", "comment", "commentaire", "about"],
};

function clean(value) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function normHeader(value) {
  return clean(value).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function err(key) {
  const e = new Error(key);
  e.code = key;
  return e;
}

export function rowsFromSource({ kind, rows, googleSheetUrl }) {
  if (kind === "google_sheet") {
    return parseGoogleSheetRows(googleSheetUrl);
  }
  if (kind === "xlsx" || kind === "csv") {
    const safeRows = Array.isArray(rows) ? rows : [];
    const headerSet = [];
    const seen = new Set();
    for (const row of safeRows) {
      if (!row || typeof row !== "object" || Array.isArray(row)) continue;
      for (const key of Object.keys(row)) {
        const k = clean(key);
        if (!k || seen.has(k)) continue;
        seen.add(k);
        headerSet.push(k);
      }
    }
    return { headers: headerSet, rows: safeRows };
  }
  throw err("crm.projectLists.import.errors.sourceInvalid");
}

export function suggestMapping(headers = [], existingFields = []) {
  const mapping = {};
  const used = new Set();
  for (const header of headers) {
    const h = normHeader(header);
    let found = "";
    for (const target of TARGETS) {
      if (used.has(target)) continue;
      const hints = HEADER_HINTS[target] || [];
      if (hints.some((hint) => h === hint || h.includes(hint))) {
        found = target;
        break;
      }
    }
    if (found) {
      mapping[header] = found;
      used.add(found);
      continue;
    }
    const existing = (existingFields || []).find((f) => normHeader(f.label) === h);
    mapping[header] = existing ? `field:${existing.id}` : "ignore";
  }
  return mapping;
}

export function detectChoiceColumns(rows = [], headers = []) {
  const out = [];
  for (const header of headers) {
    const counts = new Map();
    let nonEmpty = 0;
    for (const row of rows) {
      const value = clean(row?.[header]);
      if (!value) continue;
      nonEmpty += 1;
      counts.set(value, (counts.get(value) || 0) + 1);
    }
    const distinct = counts.size;
    if (distinct < 2 || distinct > MAX_CHOICE_DISTINCT) continue;
    // A dropdown repeats its values: at most 60% of the filled cells are distinct.
    // Names, emails and phones (almost all distinct) never qualify.
    if (distinct > nonEmpty * 0.6) continue;
    out.push({
      header,
      options: [...counts.keys()],
      nonEmpty,
    });
  }
  return out;
}

function normalizeMapping(mapping) {
  return mapping && typeof mapping === "object" && !Array.isArray(mapping) ? mapping : {};
}

function buildPersonFromRow(row, mapping, listFields) {
  const person = { fieldValues: {} };
  for (const [header, target] of Object.entries(normalizeMapping(mapping))) {
    const value = clean(row?.[header]);
    if (!target || target === "ignore" || !value) continue;
    if (TARGETS.includes(target)) {
      person[target] = value;
      continue;
    }
    if (typeof target === "string" && target.startsWith("field:")) {
      const fieldId = target.slice("field:".length);
      if (fieldId) person.fieldValues[fieldId] = value;
      continue;
    }
    if (target === "new" || (typeof target === "string" && target.startsWith("new:"))) {
      const label = target === "new" ? clean(header) : target.slice("new:".length).trim();
      const field = (listFields || []).find((f) => normHeader(f.label) === normHeader(label));
      if (field) person.fieldValues[String(field.id)] = value;
    }
  }
  return person;
}

function reasonDetail(rowNumber, person, reason) {
  return {
    row: rowNumber,
    reason,
    name: person?.name || "",
    email: person?.email || "",
    phone: person?.phone || "",
  };
}

function mergeEmptyFieldValues(existingValues, incomingValues) {
  const existing = existingValues && typeof existingValues === "object" ? existingValues : {};
  const incoming = incomingValues && typeof incomingValues === "object" ? incomingValues : {};
  let changed = false;
  const merged = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    const cur = merged[key];
    const curEmpty = cur === undefined || cur === null || String(cur).trim() === "";
    const nextEmpty = value === undefined || value === null || String(value).trim() === "";
    if (curEmpty && !nextEmpty) {
      merged[key] = value;
      changed = true;
    }
  }
  return { changed, merged };
}

export async function previewImport({ listId, rows = [], mapping = {} }) {
  const list = await getProjectListWithDetails(listId);
  if (!list) throw err("crm.projectLists.errors.notFound");

  const safeRows = Array.isArray(rows) ? rows : [];
  if (safeRows.length > MAX_ROWS) throw err("crm.projectLists.import.errors.tooManyRows");

  const counts = { rows_read: safeRows.length, matched: 0, created: 0, to_review: 0, skipped: 0 };
  const details = [];
  const seen = new Set();

  for (let i = 0; i < safeRows.length; i += 1) {
    const row = safeRows[i];
    const person = buildPersonFromRow(row, mapping, list.fields || []);
    const dedupKey = personDedupKey(person);
    if (dedupKey && seen.has(dedupKey)) {
      counts.skipped += 1;
      details.push(reasonDetail(i + 2, person, "duplicateInFile"));
      continue;
    }
    if (dedupKey) seen.add(dedupKey);

    const resolved = await resolveListPerson({
      listId,
      list,
      person,
      actor: null,
      flagConflicts: false,
      dryRun: true,
    });
    if (!resolved.ok) {
      // validation/name issues surfaced as to_review in preview (no write)
      counts.to_review += 1;
      details.push(reasonDetail(i + 2, resolved.normalized || person, resolved.error || "invalid"));
      continue;
    }

    if (resolved.outcome === "matched" || resolved.outcome === "matched_existing") {
      counts.matched += 1;
    } else if (resolved.outcome === "created") {
      counts.created += 1;
    } else if (resolved.outcome === "to_review") {
      counts.to_review += 1;
      details.push(reasonDetail(i + 2, resolved.normalized, resolved.reason || "toReview"));
    } else if (resolved.outcome === "skipped") {
      counts.skipped += 1;
      details.push(reasonDetail(i + 2, resolved.normalized, resolved.reason || "skipped"));
    }
  }

  return { counts, details, totalRows: safeRows.length };
}

function buildNewFields(mapping, headers, rows, existingFields) {
  const existingLabels = new Set((existingFields || []).map((f) => normHeader(f.label)));
  const newFields = [];
  const seen = new Set();
  for (const header of headers) {
    const target = normalizeMapping(mapping)[header];
    if (target !== "new" && !(typeof target === "string" && target.startsWith("new:"))) continue;
    const label = clean(header);
    const key = normHeader(label);
    if (!label || !key || existingLabels.has(key) || seen.has(key)) continue;
    const choice = detectChoiceColumns(rows, [header])[0];
    newFields.push({
      label,
      type: choice ? "choice" : "text",
      options: choice ? choice.options : [],
    });
    seen.add(key);
  }
  return newFields;
}

export async function executeImport({
  listId,
  sourceKind,
  sourceName,
  rows = [],
  mapping = {},
  actor,
}) {
  const list = await getProjectListWithDetails(listId);
  if (!list) throw err("crm.projectLists.errors.notFound");
  if (list.status !== "active") throw err("crm.projectLists.errors.listArchived");

  const safeRows = Array.isArray(rows) ? rows : [];
  if (safeRows.length > MAX_ROWS) throw err("crm.projectLists.import.errors.tooManyRows");

  const headers = [];
  const seenH = new Set();
  for (const row of safeRows) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    for (const key of Object.keys(row)) {
      const k = clean(key);
      if (!k || seenH.has(k)) continue;
      seenH.add(k);
      headers.push(k);
    }
  }

  const newFields = buildNewFields(mapping, headers, safeRows, list.fields || []);
  if (newFields.length > 0) {
    await insertProjectListFields(listId, newFields.map((f, i) => ({ ...f, position: (list.fields?.length || 0) + i + 1 })));
  }
  const freshList = await getProjectListWithDetails(listId);

  const counts = { rows_read: safeRows.length, matched: 0, created: 0, to_review: 0, skipped: 0 };
  const details = [];
  const seen = new Set();
  // The import row is written first so new members can carry its id; its counts are filled in at the end.
  const importRow = await insertProjectListImport({
    listId,
    sourceKind,
    sourceName: clean(sourceName) || null,
    rowsRead: 0,
    matched: 0,
    created: 0,
    toReview: 0,
    skipped: 0,
    details: [],
    createdBy: actor?.cid ?? null,
  });
  const importId = importRow?.id ?? null;

  for (let i = 0; i < safeRows.length; i += 1) {
    const row = safeRows[i];
    const person = buildPersonFromRow(row, mapping, freshList?.fields || []);
    const dedupKey = personDedupKey(person);
    if (dedupKey && seen.has(dedupKey)) {
      counts.skipped += 1;
      details.push(reasonDetail(i + 2, person, "duplicateInFile"));
      continue;
    }
    if (dedupKey) seen.add(dedupKey);

    const resolved = await resolveListPerson({
      listId,
      list: freshList,
      person,
      actor,
      flagConflicts: true,
      dryRun: false,
      linkEmailWhenOnList: true,
    });

    if (!resolved.ok) {
      counts.to_review += 1;
      details.push(reasonDetail(i + 2, resolved.normalized || person, resolved.error || "invalid"));
      continue;
    }

    if (resolved.outcome === "matched_existing") {
      counts.matched += 1;
      const merge = mergeEmptyFieldValues(resolved.existingMember?.field_values, resolved.fieldValues);
      if (merge.changed) {
        await updateProjectListMember(resolved.existingMember.id, { fieldValues: merge.merged });
      }
      continue;
    }

    if (resolved.outcome === "matched" || resolved.outcome === "created") {
      // Known contact not yet on the list, or a contact just created: add them.
      const createdMember = await insertProjectListMember({
        listId,
        contactCid: resolved.contactCid,
        organisation: resolved.normalized.organisation || null,
        jobTitle: resolved.normalized.jobTitle || null,
        description: resolved.normalized.description || null,
        fieldValues: resolved.fieldValues,
        addedVia: "import",
        importId,
        createdBy: actor?.cid ?? null,
      });
      if (createdMember) counts[resolved.outcome] += 1;
      else {
        counts.to_review += 1;
        details.push(reasonDetail(i + 2, resolved.normalized, "createMemberFailed"));
      }
      continue;
    }

    if (resolved.outcome === "to_review") {
      counts.to_review += 1;
      details.push(reasonDetail(i + 2, resolved.normalized, resolved.reason || "toReview"));
      continue;
    }

    // "skipped", or any outcome this loop doesn't know: never lose a row from the counts.
    counts.skipped += 1;
    details.push(reasonDetail(i + 2, resolved.normalized || person, resolved.reason || "skipped"));
  }

  if (importId) {
    await updateProjectListImport(importId, {
      rowsRead: counts.rows_read,
      matched: counts.matched,
      created: counts.created,
      toReview: counts.to_review,
      skipped: counts.skipped,
      details,
    });
  }

  return { counts, details, importId, newFields };
}
