import db from "@/lib/db";

/**
 * KNOWLEDGE BASE FOLDERS — data access only.
 *
 * Every statement that reads or writes a folder, or changes which folder a
 * document sits in, lives here. The decisions (name rules, duplicate detection,
 * refusing to delete a non-empty folder, choosing the default folder) live in
 * `@/services/knowledge/folders`.
 *
 * Folders are FLAT on purpose: one level, no nesting.
 */

/**
 * Runtime self-heal for a database that has not had
 * `src/migrations/055_knowledge_folders.sql` applied yet.
 *
 * The folder reference is added NULLABLE here on purpose — the one-time
 * migration owns the backfill and the NOT NULL constraint. The application
 * supplies a folder on every write path, so the rule holds in practice even on
 * a database where the migration has not run. Every statement is idempotent and
 * the database layer sends each one at most once per process.
 */
let schemaPromise = null;

export function ensureKnowledgeFoldersSchema() {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.execute(`CREATE TABLE IF NOT EXISTS v2_knowledge_folders (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        created_by TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      )`);
      await db.execute(
        `CREATE UNIQUE INDEX IF NOT EXISTS uq_knowledge_folders_name ON v2_knowledge_folders (lower(name))`,
      );

      // The knowledge tables themselves may be absent on a brand-new database;
      // create them in the schema's own shape so this self-heal cannot fail on
      // a missing target table.
      await db.execute(`CREATE TABLE IF NOT EXISTS v2_knowledge_bank (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        url TEXT NOT NULL DEFAULT '[]',
        is_archived INTEGER DEFAULT 0,
        folder_id INTEGER REFERENCES v2_knowledge_folders(id) ON DELETE RESTRICT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      )`);
      await db.execute(`CREATE TABLE IF NOT EXISTS v2_knowledge_attachments (
        id SERIAL PRIMARY KEY,
        note_id INTEGER NOT NULL REFERENCES v2_knowledge_bank(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        url TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
      )`);

      // Additive on databases that already have the tables.
      await db.execute(
        `ALTER TABLE v2_knowledge_bank ADD COLUMN IF NOT EXISTS folder_id INTEGER REFERENCES v2_knowledge_folders(id) ON DELETE RESTRICT`,
      );
      await db.execute(
        `ALTER TABLE v2_knowledge_bank ADD COLUMN IF NOT EXISTS is_archived INTEGER DEFAULT 0`,
      );
      await db.execute(
        `CREATE INDEX IF NOT EXISTS idx_knowledge_bank_folder_id ON v2_knowledge_bank(folder_id)`,
      );
      await db.execute(
        `CREATE INDEX IF NOT EXISTS idx_knowledge_attachments_note_id ON v2_knowledge_attachments(note_id)`,
      );
      return true;
    })().catch((error) => {
      schemaPromise = null; // allow a retry on the next request
      throw error;
    });
  }
  return schemaPromise;
}

/** Every folder, alphabetical, with how many documents it holds. */
export async function selectFoldersWithCounts() {
  return db.execute(`
    SELECT f.id,
           f.name,
           f.description,
           f.created_by,
           f.created_at,
           (COUNT(n.id) FILTER (WHERE COALESCE(n.is_archived, 0) = 0))::int AS document_count,
           COUNT(n.id)::int AS total_document_count
      FROM v2_knowledge_folders f
      LEFT JOIN v2_knowledge_bank n ON n.folder_id = f.id
     GROUP BY f.id, f.name, f.description, f.created_by, f.created_at
     ORDER BY lower(f.name) ASC
  `);
}

/** One folder by id. */
export async function selectFolderById(id) {
  return db.execute({
    sql: "SELECT * FROM v2_knowledge_folders WHERE id = ?",
    args: [id],
  });
}

/** One folder by name, case-insensitively (duplicate detection). */
export async function selectFolderByName(name) {
  return db.execute({
    sql: "SELECT * FROM v2_knowledge_folders WHERE lower(name) = lower(?)",
    args: [name],
  });
}

/** Create a folder, returning its id. */
export async function insertFolder({ name, description, createdBy }) {
  return db.execute({
    sql: `INSERT INTO v2_knowledge_folders (name, description, created_by)
          VALUES (?, ?, ?) RETURNING id`,
    args: [name, description || "", createdBy || null],
  });
}

/** Rename a folder. */
export async function updateFolderName(id, name) {
  return db.execute({
    sql: "UPDATE v2_knowledge_folders SET name = ?, updated_at = timezone('utc'::text, now()) WHERE id = ?",
    args: [name, id],
  });
}

/** Delete a folder row (the service has already checked it is empty). */
export async function deleteFolderRow(id) {
  return db.execute({
    sql: "DELETE FROM v2_knowledge_folders WHERE id = ?",
    args: [id],
  });
}

/** How many documents a folder holds, archived ones included. */
export async function countDocumentsInFolder(id) {
  return db.execute({
    sql: "SELECT COUNT(*)::int AS count FROM v2_knowledge_bank WHERE folder_id = ?",
    args: [id],
  });
}

/** Put a set of documents into one folder. */
export async function updateNotesFolder(noteIds, folderId) {
  if (!noteIds.length) return { rows: [], rowsAffected: 0 };
  const placeholders = noteIds.map(() => "?").join(", ");
  return db.execute({
    sql: `UPDATE v2_knowledge_bank SET folder_id = ? WHERE id IN (${placeholders})`,
    args: [folderId, ...noteIds],
  });
}

/** Put every document of one folder into another (folder merge). */
export async function moveAllNotesToFolder(sourceFolderId, targetFolderId) {
  return db.execute({
    sql: "UPDATE v2_knowledge_bank SET folder_id = ? WHERE folder_id = ?",
    args: [targetFolderId, sourceFolderId],
  });
}
