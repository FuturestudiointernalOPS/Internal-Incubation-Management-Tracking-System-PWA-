import { NextResponse } from "next/server";
import { initDb } from "@/lib/db";
import { requireAuth } from "@/server/auth/guards";
import { requireAuthorization } from "@/models/authorization/index";
import { selectContactsByTerm, selectStaffByTerm } from "@/models/contactLookupStore";
import { INTERNAL_STAFF_ROLE, PROGRAM_MANAGER_ROLE } from "@/lib/identity";

export const dynamic = "force-dynamic";

/**
 * GET /api/people/search?q=… — the people picker's read.
 *
 * Answers "who is already here?" WHILE an address is being typed. That matters
 * for session guests: an address ImpactOS already knows belongs to a person
 * whose own calendar the session can reach, while a look-alike address that
 * belongs to nobody only ever gets an e-mail. The picker should offer the
 * person.
 *
 * A READ, so it asks for `contacts.view` — not the `contacts.create` that
 * writing a new person through /api/people needs. It returns the same fields
 * that lookup already shows (cid, name, email, role, status) and nothing more.
 *
 * `scope=staff` narrows the read to active internal staff (the staff picker used
 * for project leads, collaborators and task assignees): one typed letter is
 * enough there, and it matches anywhere in the name or the address. With `all=1`
 * it also answers an empty term with the whole staff list (the assignee dropdown).
 *
 * Thin controller: no SQL (see @/models/contactLookupStore), no decisions
 * beyond reading the query and shaping the answer.
 */

/** A term shorter than this cannot narrow a directory — return nothing. */
const MIN_TERM_LENGTH = 2;

/** How many people the picker may show at once. */
const LIMIT = 8;

/** The staff directory is small: one letter already narrows it usefully. */
const STAFF_MIN_TERM_LENGTH = 1;
const STAFF_LIMIT = 10;
/** The dropdown lists everybody on staff; this only bounds the read. */
const STAFF_ALL_LIMIT = 500;
/** Who counts as ImpactOS staff for the picker (the legacy PM label included). */
const STAFF_ROLES = [INTERNAL_STAFF_ROLE, PROGRAM_MANAGER_ROLE];

export async function GET(req) {
  try {
    await initDb();
    const authError = await requireAuth();
    if (authError) return authError;
    const capError = await requireAuthorization("contacts", "view");
    if (capError) return capError;

    // `%` and `_` are LIKE wildcards, not parts of a name or an address: strip
    // them so a term can never widen the search into the whole table.
    const searchParams = new URL(req.url).searchParams;
    const staffOnly = searchParams.get("scope") === "staff";
    const listAll = staffOnly && searchParams.get("all") === "1";
    const term = String(searchParams.get("q") || "")
      .trim()
      .toLowerCase()
      .replace(/[%_\\]/g, "");

    if (!listAll && term.length < (staffOnly ? STAFF_MIN_TERM_LENGTH : MIN_TERM_LENGTH)) {
      return NextResponse.json({ success: true, people: [] });
    }

    const { rows } = staffOnly
      ? await selectStaffByTerm(term, STAFF_ROLES, listAll ? STAFF_ALL_LIMIT : STAFF_LIMIT)
      : await selectContactsByTerm(term, LIMIT);

    return NextResponse.json({
      success: true,
      people: (rows || []).map((row) => ({
        cid: row.cid,
        name: row.name,
        email: row.email,
        role: row.role,
        status: row.status,
      })),
    });
  } catch (error) {
    console.error("[people/search]", error);
    return NextResponse.json(
      { success: false, error: "errors.somethingWrong" },
      { status: 500 },
    );
  }
}
