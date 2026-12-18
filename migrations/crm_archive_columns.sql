-- CRM rebuild, Intern 1 Phase 1 — archive before delete.
--
-- Segments and automation rules had no archive columns; leads, opportunities
-- and organisations already have deleted_at / deleted_by. The app also applies
-- these statements on first use (ensureCrmArchiveColumns in
-- src/models/crm/recordLifecycle.js), so this file is for the owner to apply
-- deliberately on staging, then production at promotion time.
--
-- Idempotent: safe to run more than once. No data is changed.

ALTER TABLE crm_segments ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE crm_segments ADD COLUMN IF NOT EXISTS deleted_by TEXT;
ALTER TABLE crm_automation_rules ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
ALTER TABLE crm_automation_rules ADD COLUMN IF NOT EXISTS deleted_by TEXT;
