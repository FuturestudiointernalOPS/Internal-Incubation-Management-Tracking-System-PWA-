-- Verification for the Knowledge Base folders migration (055).
-- Read-only: run with
--   node scripts/db-audit/run-readonly.mjs scripts/db-audit/verify-knowledge-folders.sql <env-file>

-- The exact listing query the screen uses (folder counts, active documents).
SELECT f.id, f.name, (COUNT(n.id) FILTER (WHERE COALESCE(n.is_archived, 0) = 0))::int AS document_count, COUNT(n.id)::int AS total_document_count FROM v2_knowledge_folders f LEFT JOIN v2_knowledge_bank n ON n.folder_id = f.id GROUP BY f.id, f.name, f.description, f.created_by, f.created_at ORDER BY lower(f.name) ASC;

-- The exact document query the screen uses (each document with its folder name).
SELECT n.id, n.title, n.folder_id, f.name AS folder_name FROM v2_knowledge_bank n LEFT JOIN v2_knowledge_folders f ON f.id = n.folder_id ORDER BY n.created_at DESC;

SELECT COUNT(*)::int AS notes, COUNT(folder_id)::int AS notes_with_folder FROM v2_knowledge_bank;

SELECT is_nullable, data_type FROM information_schema.columns WHERE table_name = 'v2_knowledge_bank' AND column_name = 'folder_id';

SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid = 'v2_knowledge_bank'::regclass AND contype = 'f';
