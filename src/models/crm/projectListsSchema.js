/**
 * CRM project lists schema — runtime self-healing for project contact lists.
 *
 * The migration file is the promotion record; this applies the same additive
 * DDL on first use so an environment that has not run the migration yet does
 * not fail. Every statement is idempotent (IF NOT EXISTS), so re-running is
 * free. A failed attempt is forgotten so the next call retries instead of
 * caching the failure forever.
 */
import db from "@/lib/db";

const STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS crm_project_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES v2_projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_by TEXT REFERENCES contacts(cid) ON DELETE SET NULL,
    archived_at TIMESTAMPTZ,
    archived_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS idx_crm_project_lists_project_id ON crm_project_lists(project_id)",
  `CREATE TABLE IF NOT EXISTS crm_list_step_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES crm_project_lists(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    kind TEXT NOT NULL DEFAULT 'contact' CHECK (kind IN ('contact', 'meeting', 'follow_up', 'other')),
    UNIQUE (list_id, position)
  )`,
  `CREATE TABLE IF NOT EXISTS crm_list_fields (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES crm_project_lists(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('text', 'choice', 'date', 'yesno')),
    options JSONB NOT NULL DEFAULT '[]'::jsonb,
    position INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS crm_list_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES crm_project_lists(id) ON DELETE CASCADE,
    contact_cid TEXT NOT NULL REFERENCES contacts(cid),
    organisation TEXT,
    job_title TEXT,
    description TEXT,
    field_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    added_via TEXT NOT NULL DEFAULT 'manual' CHECK (added_via IN ('manual', 'import')),
    import_id UUID,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (list_id, contact_cid)
  )`,
  "CREATE INDEX IF NOT EXISTS idx_crm_list_members_contact_cid ON crm_list_members(contact_cid)",
  `CREATE TABLE IF NOT EXISTS crm_list_imports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES crm_project_lists(id) ON DELETE CASCADE,
    source_kind TEXT NOT NULL CHECK (source_kind IN ('google_sheet', 'xlsx', 'csv')),
    source_name TEXT,
    rows_read INT NOT NULL DEFAULT 0,
    matched INT NOT NULL DEFAULT 0,
    created INT NOT NULL DEFAULT 0,
    to_review INT NOT NULL DEFAULT 0,
    skipped INT NOT NULL DEFAULT 0,
    details JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS idx_crm_list_imports_list_id ON crm_list_imports(list_id)",
  `CREATE TABLE IF NOT EXISTS crm_list_member_steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID NOT NULL REFERENCES crm_list_members(id) ON DELETE CASCADE,
    position INT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    kind TEXT NOT NULL CHECK (kind IN ('contact', 'meeting', 'follow_up', 'other')),
    status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'done', 'no_answer', 'declined')),
    response TEXT,
    due_at DATE,
    done_at TIMESTAMPTZ,
    done_by TEXT,
    meeting_at TIMESTAMPTZ,
    attendees JSONB NOT NULL DEFAULT '[]'::jsonb,
    meeting_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (member_id, position) DEFERRABLE INITIALLY DEFERRED
  )`,
  "CREATE INDEX IF NOT EXISTS idx_crm_list_member_steps_member_id ON crm_list_member_steps(member_id)",
  `CREATE TABLE IF NOT EXISTS crm_list_member_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    member_id UUID NOT NULL REFERENCES crm_list_members(id) ON DELETE CASCADE,
    body TEXT NOT NULL,
    links JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  "CREATE INDEX IF NOT EXISTS idx_crm_list_member_notes_member_id ON crm_list_member_notes(member_id)",
];

let ensured = null;

export function ensureCrmProjectListsSchema() {
  if (!ensured) {
    ensured = (async () => {
      for (const statement of STATEMENTS) {
        await db.execute(statement);
      }
    })().catch((error) => {
      ensured = null;
      throw error;
    });
  }
  return ensured;
}
