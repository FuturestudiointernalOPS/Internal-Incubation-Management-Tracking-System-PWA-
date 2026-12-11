-- =============================================================================
-- 055 — KNOWLEDGE BASE FOLDERS
--
-- Every knowledge document (a "note" with its attachments) belongs to exactly
-- one folder. Folders are FLAT: one level, no nesting.
--
-- Existing documents cannot be left without a folder, so this file:
--   1. creates the folder storage,
--   2. ensures a default folder ("General"),
--   3. puts every existing document into it,
--   4. makes the folder reference compulsory.
--
-- One statement per line so scripts/db-audit/apply-schema-file.mjs can run it.
-- The backfill UPDATE makes the runner require --allow-destructive; that is
-- expected — read this file, then run it deliberately against staging first.
-- =============================================================================

CREATE TABLE IF NOT EXISTS v2_knowledge_folders (id SERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', created_by TEXT, created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL, updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL);

-- Case-insensitive uniqueness: "Finance" and "finance" are the same drawer.
CREATE UNIQUE INDEX IF NOT EXISTS uq_knowledge_folders_name ON v2_knowledge_folders (lower(name));

-- The base knowledge table may not exist yet on a fresh database; create it in
-- its own shape (with the folder reference) so the ALTER below is a no-op.
CREATE TABLE IF NOT EXISTS v2_knowledge_bank (id SERIAL PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', url TEXT NOT NULL DEFAULT '[]', is_archived INTEGER DEFAULT 0, folder_id INTEGER REFERENCES v2_knowledge_folders(id) ON DELETE RESTRICT, created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL);

INSERT INTO v2_knowledge_folders (name, description) SELECT 'General', 'Default folder for documents that have none.' WHERE NOT EXISTS (SELECT 1 FROM v2_knowledge_folders WHERE lower(name) = lower('General'));

ALTER TABLE v2_knowledge_bank ADD COLUMN IF NOT EXISTS folder_id INTEGER REFERENCES v2_knowledge_folders(id) ON DELETE RESTRICT;

UPDATE v2_knowledge_bank SET folder_id = (SELECT id FROM v2_knowledge_folders WHERE lower(name) = lower('General') LIMIT 1) WHERE folder_id IS NULL;

ALTER TABLE v2_knowledge_bank ALTER COLUMN folder_id SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_knowledge_bank_folder_id ON v2_knowledge_bank(folder_id);
