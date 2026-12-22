/**
 * ImpactOS — Shared Constants & Utilities
 *
 * Consolidates patterns duplicated across 7+ pages.
 * Import these instead of redefining STATUS_CONFIG, MONTHS,
 * formatLabel, getWeekNumber in every component.
 */

// ─── STATUS CONFIGURATION ──────────────────────────────────────────────

export const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/20",
    dot: "bg-slate-400",
  },
  in_progress: {
    label: "Active",
    color: "text-blue-400",
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    dot: "bg-blue-400",
  },
  blocked: {
    label: "Blocked",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
    dot: "bg-rose-400",
  },
  completed: {
    label: "Done",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    dot: "bg-emerald-400",
  },
  approved: {
    label: "Approved",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    dot: "bg-emerald-400",
  },
  rejected: {
    label: "Rejected",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
    dot: "bg-rose-400",
  },
  revision_requested: {
    label: "Revision",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    dot: "bg-amber-400",
  },
  draft: {
    label: "Draft",
    color: "text-indigo-400",
    bg: "bg-indigo-500/10",
    border: "border-indigo-500/20",
    dot: "bg-indigo-400",
  },
  carried_over: {
    label: "Carryover",
    color: "text-indigo-400",
    bg: "bg-indigo-500/10",
    border: "border-indigo-500/20",
    dot: "bg-indigo-400",
  },
  archived: {
    label: "Archived",
    color: "text-slate-500",
    bg: "bg-slate-500/10",
    border: "border-slate-500/20",
    dot: "bg-slate-500",
  },
  todo: {
    label: "To do",
    color: "text-slate-400",
    bg: "bg-slate-500/10",
    border: "border-slate-500/20",
    dot: "bg-slate-400",
  },
  done: {
    label: "Done",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    border: "border-emerald-500/20",
    dot: "bg-emerald-400",
  },
  no_answer: {
    label: "No answer",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    border: "border-amber-500/20",
    dot: "bg-amber-400",
  },
  declined: {
    label: "Declined",
    color: "text-rose-400",
    bg: "bg-rose-500/10",
    border: "border-rose-500/20",
    dot: "bg-rose-400",
  },
};

// ─── SEVERITY COLORS ───────────────────────────────────────────────────

// ─── MONTHS ────────────────────────────────────────────────────────────

export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// ─── WEEK DAYS ─────────────────────────────────────────────────────────

export const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

// ─── DATE UTILITIES ────────────────────────────────────────────────────

/**
 * Get ISO week number for a given date
 */
export function getWeekNumber(date) {
  const utcDate = new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
  );
  const dayNum = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  return Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
}

/**
 * Returns today's date in the local timezone as "YYYY-MM-DD".
 * Prefer this over `new Date().toISOString().slice(0, 10)`, which returns UTC
 * and can shift the date by one day for non-UTC timezones.
 */
export function getLocalToday() {
  return formatLocalDay(new Date());
}

function formatLocalDay(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** The Monday of the week containing `date`, as a local `YYYY-MM-DD`. */
export function getWeekStartDay(date = new Date()) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - ((date.getDay() + 6) % 7));
  return formatLocalDay(monday);
}

/**
 * The earliest start date a task in the current reporting week may have.
 *
 * Monday–Saturday: the Monday of this week, so work done earlier in the same
 * week can still be recorded. Sunday: today only — backdating closes after
 * Saturday.
 */
export function getCurrentWeekEarliestStart(now = new Date()) {
  return now.getDay() === 0 ? formatLocalDay(now) : getWeekStartDay(now);
}

// ─── FACILITATOR WEEKLY REVIEW OPTIONS ────────────────────────────────
// Stable codes stored in the DB. The UI maps each code to a localized label
// via the `pmMisc.facilitators.weeklyReview.*` i18n keys (rating_*, engagement_*,
// attention_*).
export const FACILITATOR_REVIEW_OPTIONS = {
  ratings: ["excellent", "good", "okay", "difficult"],
  engagement: ["high", "moderate", "low", "concerning"],
  attention: [
    "nothing",
    "participant",
    "group",
    "attendance",
    "session",
    "assignment",
    "other",
  ],
};

/**
 * Format a date string to a human-readable format
 * @param {string|Date} date
 * @param {object} [options]
 * @param {boolean} [options.short=false] - Use short month format
 * @returns {string}
 */
export function formatDate(date, options = {}, lang = "en") {
  if (!date) return "—";
  try {
    const parsedDate = new Date(date);
    return parsedDate.toLocaleDateString(lang, {
      month: options.short ? "short" : "long",
      day: "numeric",
      year:
        parsedDate.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
    });
  } catch {
    return String(date);
  }
}

/**
 * Locale-aware date formatter for arbitrary Intl options.
 * e.g. formatLocaleDate(d, { weekday: "long", month: "long", day: "numeric" }, "fr")
 */
export function formatLocaleDate(date, options = {}, lang = "en") {
  if (!date) return "";
  try {
    return new Date(date).toLocaleDateString(lang, options);
  } catch {
    return String(date);
  }
}

// ─── STRING UTILITIES ──────────────────────────────────────────────────

/**
 * Convert snake_case or kebab-case to Title Case
 */
export function formatLabel(val) {
  if (!val || val === "—") return "—";
  if (typeof val !== "string") return String(val);
  return val.replace(/[-_]/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

// ─── EMAIL TEMPLATE VARIABLES ──────────────────────────────────

/**
 * A message placeholder: `{{name}}`. Spaces inside the braces are tolerated
 * (`{{ name }}`), because a hand-typed template should not fail on a space.
 *
 * One definition, shared by the sender (which substitutes the names it was
 * given) and the editors (which warn about the names it will NOT provide).
 */
export const TEMPLATE_VARIABLE_PATTERN = /\{\{([^{}]*)\}\}/g;

/** The variable names a template text uses, in first-seen order and de-duplicated. */
export function templateVariableNames(text) {
  const names = [];
  const seen = new Set();
  for (const match of String(text || "").matchAll(/\{\{([^{}]*)\}\}/g)) {
    const name = match[1].trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

/**
 * The names a template uses that the sender will NOT substitute — and
 * therefore removes before the message goes out. `accepted` is the variable
 * list an editor offers for that message; anything outside it is a name the
 * author invented and no value will ever be filled in for.
 */
export function findUnknownTemplateVariables(text, accepted = []) {
  const known = new Set((accepted || []).map((name) => String(name).trim()));
  return templateVariableNames(text).filter((name) => !known.has(name));
}

/**
 * A result template's scheduled delay in MINUTES, or null when the entry sets
 * none. One definition, so the two editors that write it and the sender that
 * reads it agree on what "set" means: an explicit 0 is a value (send by hand),
 * not an absence to fall through. `delay_hours` written by an earlier version
 * is still honoured (×60) so no saved setting is lost.
 */
export function readResultDelayMinutes(entry) {
  if (!entry) return null;
  const read = (value) => {
    if (value === undefined || value === null || value === "") return null;
    const amount = Number(value);
    if (!Number.isFinite(amount) || amount < 0) return null;
    return Math.floor(amount);
  };
  const minutes = read(entry.delay_minutes);
  if (minutes !== null) return minutes;
  const hours = read(entry.delay_hours);
  return hours !== null ? hours * 60 : null;
}

/**
 * The names each message template can use — exactly the names its sender fills
 * in. ONE definition, so the editor's hint, its unknown-name warning and the
 * sender cannot drift apart. Anything outside this list is deleted before the
 * message goes out (see applyTemplate), never shipped as raw `{{text}}`.
 */
export const TEMPLATE_VARIABLES = {
  acknowledgement: ["name", "form_name", "organization"],
  approval: ["name", "form_name", "score", "group_name", "organization", "decision", "comment"],
  rejection: ["name", "form_name", "score", "group_name", "organization", "decision", "comment"],
  activation: ["name", "role", "organization", "activation_link", "programName", "form_name", "group_name"],
  existing_user: ["name", "role", "organization", "login_url", "programName", "form_name", "group_name"],
  result: ["name", "organization", "score", "project_name", "document_access"],
};

// ─── NUMBER UTILITIES ──────────────────────────────────────────────────

/**
 * Average objective progress — one 0–100 number for a set of strategic objectives.
 *
 * Every objective weighs the same, so the programme figure is simply their
 * average. Each objective's own `progress` is already a 0–100 rate: the share of
 * its expected approved deliverables that the programme's active participants
 * reached. This is the single definition of "objective progress", so every screen
 * (PM dashboard, programme detail) shows the same number.
 *
 * @param {Array<{ progress?: number|string }>} objectives
 * @returns {number|null} 0–100, or null when there is no objective to average
 */
export function averageKpiProgress(objectives) {
  const list = (objectives || []).filter(Boolean);
  if (list.length === 0) return null;

  const score = list.reduce(
    (sum, objective) => sum + (parseFloat(objective.progress) || 0),
    0,
  );

  return Math.max(0, Math.min(100, Math.round(score / list.length)));
}

// ─── COLOR CONSTANTS ───────────────────────────────────────────────────

// ─── SERVER ERROR → i18n KEY MAPPING ──────────────────────────────────
// Some API routes return hardcoded English literals (see src/lib/auth.js).
// Map the known literals to translation keys so the client can localize them.
export function getServerErrorKey(message) {
  const map = {
    "Authentication required.": "errors.authRequired",
    "Insufficient permissions.": "errors.insufficientPermissions",
    "Authentication system failure.": "errors.authSystemFailure",
    "Authorization system failure.": "errors.authzSystemFailure",
    "Network error. Please try again.": "errors.networkError",
    "Something went wrong. Please try again.": "errors.somethingWrong",
    "Not found.": "errors.notFound",
  };
  return map[message] || null;
}
