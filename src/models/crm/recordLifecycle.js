/**
 * CRM records — archive, restore and permanent delete (REPOSITORY layer).
 *
 * One registry for every CRM record type that can be archived: its table, the
 * column that names it, and the rows that would be LOST with it (activities,
 * score or stage history, people links, automation runs). Archiving uses the
 * `deleted_at` / `deleted_by` columns. The rule (archive first; a record with
 * history stays archived) lives in `@/services/crm/recordLifecycle`.
 *
 * Activities are append-only and pipelines have no delete, so neither is here.
 * Table and column names below are constants, never user input.
 */
import db from "@/lib/db";

const CRM_RECORDS = {
  lead: {
    table: "crm_leads",
    label: "title",
    history: [
      "EXISTS (SELECT 1 FROM crm_activities h WHERE h.lead_id = t.id)",
      "EXISTS (SELECT 1 FROM crm_lead_score_history h WHERE h.lead_id = t.id)",
    ],
  },
  opportunity: {
    table: "crm_opportunities",
    label: "name",
    history: [
      "EXISTS (SELECT 1 FROM crm_activities h WHERE h.opportunity_id = t.id)",
      "EXISTS (SELECT 1 FROM crm_opportunity_stage_history h WHERE h.opportunity_id = t.id)",
    ],
  },
  organization: {
    table: "crm_organizations",
    label: "name",
    history: [
      "EXISTS (SELECT 1 FROM crm_contact_organizations h WHERE h.organization_id = t.id)",
      "EXISTS (SELECT 1 FROM crm_activities h WHERE h.organization_id = t.id)",
      "EXISTS (SELECT 1 FROM crm_leads h WHERE h.organization_id = t.id)",
      "EXISTS (SELECT 1 FROM crm_opportunities h WHERE h.organization_id = t.id)",
    ],
  },
  segment: { table: "crm_segments", label: "name", history: [] },
  automation: {
    table: "crm_automation_rules",
    label: "name",
    history: ["EXISTS (SELECT 1 FROM crm_automation_executions h WHERE h.rule_id = t.id)"],
  },
};

export const CRM_ARCHIVABLE_KINDS = Object.keys(CRM_RECORDS);

function recordOf(kind) {
  const record = CRM_RECORDS[kind];
  if (!record) throw new Error(`Unknown CRM record kind: ${kind}`);
  return record;
}

/**
 * Segments and automation rules were created without archive columns
 * (migrations/phase6_crm_intelligence.sql). Same contract as
 * migrations/crm_archive_columns.sql, applied once per process on first use.
 */
let archiveColumnsPromise = null;
export function ensureCrmArchiveColumns() {
  if (!archiveColumnsPromise) {
    archiveColumnsPromise = (async () => {
      for (const table of ["crm_segments", "crm_automation_rules"]) {
        await db.execute(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ`);
        await db.execute(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS deleted_by TEXT`);
      }
    })().catch((error) => {
      archiveColumnsPromise = null;
      throw error;
    });
  }
  return archiveColumnsPromise;
}

/** { id, label, archived, has_history } for one record, archived or not; null when absent. */
export async function getCrmRecordLifecycle(kind, id) {
  const { table, label, history } = recordOf(kind);
  await ensureCrmArchiveColumns();
  const hasHistory = history.length ? history.join(" OR ") : "false";
  const result = await db.execute({
    sql: `SELECT t.id, t.${label} AS label, t.deleted_at IS NOT NULL AS archived, (${hasHistory}) AS has_history
          FROM ${table} t WHERE t.id = ?`,
    args: [id],
  });
  return result.rows[0] || null;
}

/** Archive (set deleted_at); a no-op on an already archived record. */
export async function archiveCrmRecordRow(kind, id, byCid) {
  const { table } = recordOf(kind);
  await ensureCrmArchiveColumns();
  return db.execute({
    sql: `UPDATE ${table} SET deleted_at = NOW(), deleted_by = ?, updated_at = NOW()
          WHERE id = ? AND deleted_at IS NULL RETURNING id`,
    args: [byCid ?? null, id],
  });
}

/** Restore (clear deleted_at); a no-op on a record that is not archived. */
export async function restoreCrmRecordRow(kind, id) {
  const { table } = recordOf(kind);
  await ensureCrmArchiveColumns();
  return db.execute({
    sql: `UPDATE ${table} SET deleted_at = NULL, deleted_by = NULL, updated_at = NOW()
          WHERE id = ? AND deleted_at IS NOT NULL RETURNING id`,
    args: [id],
  });
}

/** Permanently delete an ARCHIVED record (the guard has already run). */
export async function deleteArchivedCrmRecordRow(kind, id) {
  const { table } = recordOf(kind);
  return db.execute({
    sql: `DELETE FROM ${table} WHERE id = ? AND deleted_at IS NOT NULL RETURNING id`,
    args: [id],
  });
}
