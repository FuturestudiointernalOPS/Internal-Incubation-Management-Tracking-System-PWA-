/**
 * Form answers, made readable — shared by every screen and document that shows
 * what a person answered to a call (the result PDF, the CRM person profile).
 *
 * Pure: no database, no HTTP. Submission data is keyed by field id (older rows
 * by label); a key whose field was later removed from the form keeps its raw key
 * as the label, so no answer is ever lost from view.
 */
import { formatCountryAnswer } from "@/lib/countries";

/** Render one submission answer value as text (phone JSON → "code number", lists → joined). */
export function formatAnswerValue(value, field, locale = "en") {
  if (value === undefined || value === null || value === "") return "";
  if (field?.field_type === "country") {
    return Array.isArray(value)
      ? value.map((item) => formatCountryAnswer(item, locale)).filter(Boolean).join(", ")
      : formatCountryAnswer(value, locale);
  }
  if (typeof value === "string") {
    const trimmedValue = value.trim();
    if (trimmedValue.startsWith("{") && trimmedValue.includes('"code"')) {
      try {
        const parsedCode = JSON.parse(trimmedValue);
        if (parsedCode.code && parsedCode.number) return `${parsedCode.code} ${parsedCode.number}`;
      } catch (_) {}
    }
    return trimmedValue;
  }
  if (Array.isArray(value)) return value.map((item) => formatAnswerValue(item, field, locale)).filter(Boolean).join(", ");
  if (typeof value === "object") {
    try {
      return JSON.stringify(value);
    } catch (_) {
      return String(value);
    }
  }
  return String(value);
}

function asObject(data) {
  if (data && typeof data === "object" && !Array.isArray(data)) return data;
  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch (_) {
      return {};
    }
  }
  return {};
}

/**
 * Submission data + the form's fields → ordered `{ key, label, value, removed }`
 * pairs: the form's questions first, in the form's order, then any answer whose
 * field no longer exists (`removed: true`, labelled with its raw key). Hidden
 * fields and empty answers are left out.
 */
export function formAnswerPairs(data, fields = [], locale = "en") {
  const answers = asObject(data);
  const used = new Set();
  const pairs = [];
  for (const field of fields || []) {
    const id = String(field.id);
    used.add(id);
    if (field.label) used.add(field.label);
    if (String(field.field_type || "") === "hidden") continue;
    const value = formatAnswerValue(answers[id] ?? (field.label ? answers[field.label] : undefined), field, locale);
    if (value) pairs.push({ key: id, label: field.label || id, value, removed: false });
  }
  for (const [key, raw] of Object.entries(answers)) {
    if (used.has(key)) continue;
    const value = formatAnswerValue(raw, null, locale);
    if (value) pairs.push({ key, label: key, value, removed: true });
  }
  return pairs;
}
