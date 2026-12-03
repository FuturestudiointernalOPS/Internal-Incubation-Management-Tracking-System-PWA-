/**
 * KNOWLEDGE BASE FOLDERS — the decisions.
 *
 * Flat folders, one level. Every document belongs to exactly one folder, so:
 *   - a folder name is required, trimmed and unique (case-insensitive);
 *   - a folder holding at least one document cannot be deleted;
 *   - "merging" a folder moves every document it holds into another folder,
 *     then deletes the now-empty source folder — the folder itself never moves;
 *   - a document written without a folder lands in the default folder, which is
 *     created on demand.
 *
 * Statements live in `@/models/knowledgeFoldersStore`; nothing here runs SQL.
 */

import {
  ensureKnowledgeFoldersSchema,
  selectFoldersWithCounts,
  selectFolderById,
  selectFolderByName,
  insertFolder,
  updateFolderName,
  deleteFolderRow,
  countDocumentsInFolder,
  updateNotesFolder,
  moveAllNotesToFolder,
} from "@/models/knowledgeFoldersStore";

export const DEFAULT_FOLDER_NAME = "General";
export const FOLDER_NAME_MAX_LENGTH = 80;

export const KNOWLEDGE_FOLDER_ERROR = {
  INVALID_NAME: "INVALID_FOLDER_NAME",
  NAME_TAKEN: "FOLDER_NAME_TAKEN",
  NOT_FOUND: "FOLDER_NOT_FOUND",
  NOT_EMPTY: "FOLDER_NOT_EMPTY",
  INVALID_MOVE: "INVALID_MOVE",
};

export class KnowledgeFolderError extends Error {
  constructor(code, { documentCount } = {}) {
    super(code);
    this.name = "KnowledgeFolderError";
    this.code = code;
    this.documentCount = documentCount;
  }
}

const isUniqueViolation = (error) => error?.code === "23505";
const isForeignKeyViolation = (error) => error?.code === "23503";

/** Trim, collapse inner whitespace and enforce the length rule. */
function normalizeFolderName(value) {
  const name =
    typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > FOLDER_NAME_MAX_LENGTH) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.INVALID_NAME);
  }
  return name;
}

function toNumericId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function loadFolder(id) {
  const numericId = toNumericId(id);
  if (!numericId) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NOT_FOUND);
  }
  const result = await selectFolderById(numericId);
  if (!result.rows.length) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NOT_FOUND);
  }
  return result.rows[0];
}

async function assertNameAvailable(name, ignoreId = null) {
  const existing = await selectFolderByName(name);
  const clash =
    existing.rows.length > 0 &&
    (ignoreId == null || String(existing.rows[0].id) !== String(ignoreId));
  if (clash) throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NAME_TAKEN);
}

/** Create the folder storage and the document folder reference if missing. */
export async function ensureKnowledgeSchema() {
  await ensureKnowledgeFoldersSchema();
}

/** Every folder with its document counts, alphabetical. */
export async function listFolders() {
  await ensureKnowledgeFoldersSchema();
  const result = await selectFoldersWithCounts();
  return (result.rows || []).map((row) => ({
    ...row,
    document_count: Number(row.document_count || 0),
    total_document_count: Number(row.total_document_count || 0),
  }));
}

/** Create a folder. */
export async function createFolder({
  name,
  description = "",
  createdBy = null,
}) {
  await ensureKnowledgeFoldersSchema();
  const cleanName = normalizeFolderName(name);
  await assertNameAvailable(cleanName);

  try {
    const result = await insertFolder({
      name: cleanName,
      description,
      createdBy,
    });
    return { id: result.rows[0]?.id, name: cleanName };
  } catch (error) {
    // Two people creating the same name at once: the index is the referee.
    if (isUniqueViolation(error)) {
      throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NAME_TAKEN);
    }
    throw error;
  }
}

/** Rename a folder, keeping names unique. */
export async function renameFolder(id, name) {
  await ensureKnowledgeFoldersSchema();
  const folder = await loadFolder(id);
  const cleanName = normalizeFolderName(name);
  await assertNameAvailable(cleanName, folder.id);
  await updateFolderName(folder.id, cleanName);
  return { id: folder.id, name: cleanName };
}

/** Delete a folder — only when nothing is stored in it. */
export async function deleteFolder(id) {
  await ensureKnowledgeFoldersSchema();
  const folder = await loadFolder(id);
  const counted = await countDocumentsInFolder(folder.id);
  const documentCount = Number(counted.rows[0]?.count || 0);

  if (documentCount > 0) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NOT_EMPTY, {
      documentCount,
    });
  }

  try {
    await deleteFolderRow(folder.id);
  } catch (error) {
    // The database is the last line of defence against a race that adds a
    // document between the count above and this delete.
    if (isForeignKeyViolation(error)) {
      throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.NOT_EMPTY, {
        documentCount,
      });
    }
    throw error;
  }
  return { id: folder.id, deleted: true };
}

/**
 * Move the CONTENTS of one folder into another, then delete the emptied folder.
 * The folder itself is never moved — nothing is nested.
 */
export async function mergeFolder(id, targetFolderId) {
  await ensureKnowledgeFoldersSchema();
  const source = await loadFolder(id);
  const target = await loadFolder(targetFolderId);

  if (String(source.id) === String(target.id)) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.INVALID_MOVE);
  }

  const moved = await moveAllNotesToFolder(source.id, target.id);
  await deleteFolderRow(source.id);
  return {
    moved: Number(moved.rowsAffected || 0),
    targetFolderId: target.id,
    deletedFolderId: source.id,
  };
}

/** Move one or several documents into a folder. */
export async function moveDocuments(noteIds, folderId) {
  await ensureKnowledgeFoldersSchema();
  const target = await loadFolder(folderId);
  const ids = Array.from(
    new Set(
      (Array.isArray(noteIds) ? noteIds : [noteIds])
        .map((value) => toNumericId(value))
        .filter(Boolean),
    ),
  );

  if (!ids.length) {
    throw new KnowledgeFolderError(KNOWLEDGE_FOLDER_ERROR.INVALID_MOVE);
  }

  const result = await updateNotesFolder(ids, target.id);
  return { moved: Number(result.rowsAffected || 0), folderId: target.id };
}

/**
 * The folder a new document goes into.
 * An explicit id wins; otherwise a new folder is created; otherwise the default
 * folder is used (and created when missing).
 */
export async function resolveDocumentFolder({
  folderId,
  newFolderName,
  createdBy = null,
} = {}) {
  await ensureKnowledgeFoldersSchema();

  if (folderId != null && folderId !== "") {
    return loadFolder(folderId);
  }
  if (newFolderName != null && String(newFolderName).trim() !== "") {
    return createFolder({ name: newFolderName, createdBy });
  }
  return resolveDefaultFolder();
}

/** The default folder ("General"), created on demand. */
export async function resolveDefaultFolder() {
  await ensureKnowledgeFoldersSchema();
  const existing = await selectFolderByName(DEFAULT_FOLDER_NAME);
  if (existing.rows.length) return existing.rows[0];

  try {
    const created = await insertFolder({
      name: DEFAULT_FOLDER_NAME,
      description: "Default folder for documents that have none.",
      createdBy: "system",
    });
    return { id: created.rows[0]?.id, name: DEFAULT_FOLDER_NAME };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const again = await selectFolderByName(DEFAULT_FOLDER_NAME);
      if (again.rows.length) return again.rows[0];
    }
    throw error;
  }
}

/** Validate that a folder exists (used when editing a document's folder). */
export async function getFolderOrThrow(folderId) {
  await ensureKnowledgeFoldersSchema();
  return loadFolder(folderId);
}
