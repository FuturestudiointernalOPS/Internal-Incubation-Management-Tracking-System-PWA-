import db from "@/lib/db";

/**
 * Contact timeline store — the paginated event read plus the append helper.
 *
 * Split out of `src/models/contacts.js` (see docs/MVC_REFACTOR.md). SQL is
 * byte-identical to the statements that used to live there, so behavior is
 * unchanged; the barrel `@/models/contacts` re-exports every name.
 *
 * Model-layer rules:
 *  - No HTTP / Next.js imports here — only the db engine.
 *  - One function per query, named after the data it returns.
 */

// ── Reader scope ──────────────────────────────────────────────────────────────

/**
 * The reader's scope over timeline rows, as SQL conditions on the alias `t`:
 * CRM events only with CRM access, the per-domain whitelist, and a programme
 * manager's own programmes. Shared by a person's timeline and the CRM home's
 * recent activity, so both hide exactly the same rows.
 */
function timelineScopeConditions({ includeCrm = true, visibleModules = null, pmProgramIds } = {}) {
  const conditions = [];
  const args = [];

  // CRM events share this timeline, but they belong to the CRM (contact lists
  // included): a reader without CRM access must never receive them. Legacy rows
  // with no module at all are not CRM events and stay visible.
  if (!includeCrm) {
    conditions.push("(t.context_module IS NULL OR t.context_module NOT IN ('crm', 'crm_lists'))");
  }

  // Per-domain visibility: an event is only handed to a reader who holds the
  // right of the domain it came from. `null` means "no restriction" (a personal
  // identity reading its own record) and is deliberately distinct from an
  // empty list, which means "nothing from a named domain".
  if (Array.isArray(visibleModules)) {
    if (visibleModules.length > 0) {
      conditions.push(`(t.context_module IS NULL OR t.context_module IN (${visibleModules.map(() => "?").join(",")}))`);
      args.push(...visibleModules);
    } else {
      conditions.push("t.context_module IS NULL");
    }
  }

  if (pmProgramIds) {
    if (pmProgramIds.length > 0) {
      conditions.push(`(t.context_module != 'programs' OR t.context_id IN (${pmProgramIds.map(() => "?").join(",")}))`);
      args.push(...pmProgramIds);
    } else {
      conditions.push("t.context_module != 'programs'");
    }
  }

  return { conditions, args };
}

// ── GET /api/contacts/[cid]/timeline ──────────────────────────────────────────

/**
 * Timeline events for a contact. Program managers additionally see their own
 * programs' events; pmProgramIds is undefined for every other role.
 */
export async function getContactTimelineEvents(
  cid,
  {
    moduleFilter,
    typeFilter,
    pmProgramIds,
    limit,
    offset,
    includeCrm = true,
    visibleModules = null,
  } = {},
) {
  const scope = timelineScopeConditions({ includeCrm, visibleModules, pmProgramIds });
  const conditions = ["t.contact_cid = ?", ...scope.conditions];
  const args = [cid, ...scope.args];
  if (moduleFilter) {
    conditions.push("t.context_module = ?");
    args.push(moduleFilter);
  }
  if (typeFilter) {
    conditions.push("t.event_type = ?");
    args.push(typeFilter);
  }
  args.push(limit, offset);
  return db.execute({
    sql: `SELECT t.* FROM contact_timeline t WHERE ${conditions.join(" AND ")} ORDER BY t.created_at DESC LIMIT ? OFFSET ?`,
    args,
  });
}

/** The latest events across every person, in the reader's scope, with the person's name (CRM home). */
export async function getRecentTimelineEvents({ includeCrm = true, visibleModules = null, pmProgramIds, limit = 10 } = {}) {
  const scope = timelineScopeConditions({ includeCrm, visibleModules, pmProgramIds });
  const where = scope.conditions.length ? `WHERE ${scope.conditions.join(" AND ")}` : "";
  return db.execute({
    sql: `SELECT t.*, c.name AS contact_name
          FROM contact_timeline t
          LEFT JOIN contacts c ON c.cid = t.contact_cid
          ${where}
          ORDER BY t.created_at DESC
          LIMIT ?`,
    args: [...scope.args, limit],
  });
}

/** Minimal contact identity row for the timeline header. */
export async function getTimelineContactIdentity(cid) {
  return db.execute({
    sql: "SELECT cid, name, email, role FROM contacts WHERE cid = ?",
    args: [cid],
  });
}

/** Append an event to a contact's timeline. */
export async function createContactTimelineEvent(
  cid,
  eventType,
  description,
  actorCid,
  metadata,
) {
  return db.execute({
    sql: `INSERT INTO contact_timeline (contact_cid, event_type, description, context_module, actor_id, metadata)
            VALUES (?, ?, ?, 'crm', ?, ?::jsonb) RETURNING id, created_at`,
    args: [cid, eventType, description, actorCid, JSON.stringify(metadata || {})],
  });
}
