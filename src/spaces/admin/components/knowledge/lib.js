/**
 * Shared plumbing for the Knowledge Base screen: URLs, the response shape,
 * folder error text and the small JSON helpers. No rendering, no state.
 */

export const KNOWLEDGE_URL = "/api/knowledge";
export const FOLDERS_URL = "/api/knowledge/folders";

export const NEW_FOLDER_OPTION = "__new__";
export const ALL_FOLDERS = "all";

export const EMPTY_LIBRARY = { notes: [], folders: [] };

/** Keep the reading hook's transform identity stable (module scope). */
export const pickKnowledgeLibrary = (payload) => {
  if (!payload?.success) return EMPTY_LIBRARY;
  return {
    notes: payload.conceptNotes || [],
    folders: payload.folders || [],
  };
};

const FOLDER_ERROR_KEYS = {
  INVALID_FOLDER_NAME: "adminMisc.knowledge.folderNameInvalid",
  FOLDER_NAME_TAKEN: "adminMisc.knowledge.folderNameTaken",
  FOLDER_NOT_FOUND: "adminMisc.knowledge.folderNotFound",
  FOLDER_NOT_EMPTY: "adminMisc.knowledge.folderNotEmpty",
  INVALID_MOVE: "adminMisc.knowledge.moveInvalid",
};

/** Turn a server error code into a translated sentence. */
export function explainFolderError(t, code) {
  const key = FOLDER_ERROR_KEYS[code];
  return key
    ? t(key)
    : code || t("adminMisc.knowledge.folderActionFailed");
}

/**
 * One JSON round trip with a tolerant body parse. Returns the raw response too
 * so callers can distinguish "the server refused" from "the call failed".
 */
export async function postJson(url, payload, method = "POST") {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  return { response, data };
}

/** The default folder for a document: "General" when it exists. */
export function defaultFolderOf(folders) {
  return (
    folders.find((folder) => folder.name.toLowerCase() === "general") ||
    folders[0] ||
    null
  );
}
