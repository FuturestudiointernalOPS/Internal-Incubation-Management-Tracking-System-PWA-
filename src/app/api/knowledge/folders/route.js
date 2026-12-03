import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import {
  requireAuthorization,
  requireAnyAuthorization,
} from "@/models/authorization/index";
import {
  listFolders,
  createFolder,
  renameFolder,
  deleteFolder,
  mergeFolder,
  KnowledgeFolderError,
  KNOWLEDGE_FOLDER_ERROR,
} from "@/services/knowledge/folders";

export const dynamic = "force-dynamic";

/**
 * KNOWLEDGE BASE FOLDERS
 *
 * Flat folders. One route, action-based POST — the same shape as the venture
 * knowledge route:
 *   POST { action: "create", name }                  → create a folder
 *   POST { action: "rename", id, name }              → rename a folder
 *   POST { action: "delete", id }                    → delete an EMPTY folder
 *   POST { action: "merge", id, targetFolderId }     → move its documents into
 *                                                      another folder, then
 *                                                      delete the emptied one
 */

const FOLDER_ERROR_STATUS = {
  [KNOWLEDGE_FOLDER_ERROR.INVALID_NAME]: 400,
  [KNOWLEDGE_FOLDER_ERROR.NAME_TAKEN]: 409,
  [KNOWLEDGE_FOLDER_ERROR.NOT_FOUND]: 404,
  [KNOWLEDGE_FOLDER_ERROR.NOT_EMPTY]: 409,
  [KNOWLEDGE_FOLDER_ERROR.INVALID_MOVE]: 400,
};

function folderErrorResponse(error, context) {
  if (error instanceof KnowledgeFolderError) {
    return NextResponse.json(
      {
        success: false,
        error: error.code,
        documentCount: error.documentCount,
      },
      { status: FOLDER_ERROR_STATUS[error.code] || 400 },
    );
  }
  console.error(`${context}:`, error.message);
  return NextResponse.json(
    { success: false, error: error.message },
    { status: 500 },
  );
}

export async function GET() {
  try {
    await initDb();
    const capError = await requireAnyAuthorization([
      { module: "knowledge", capability: "view" },
      { module: "programs", capability: "create" },
    ]);
    if (capError) return capError;
    const folders = await listFolders();
    return NextResponse.json({ success: true, folders });
  } catch (error) {
    return folderErrorResponse(error, "Knowledge folders GET Error");
  }
}

export async function POST(req) {
  try {
    await initDb();
    const body = await req.json();
    const action = body.action || "create";

    if (action === "create") {
      const capError = await requireAuthorization("knowledge", "create");
      if (capError) return capError;
      const folder = await createFolder({
        name: body.name,
        description: body.description,
      });
      return NextResponse.json({ success: true, folder });
    }

    if (action === "rename") {
      const capError = await requireAuthorization("knowledge", "edit");
      if (capError) return capError;
      const folder = await renameFolder(body.id, body.name);
      return NextResponse.json({ success: true, folder });
    }

    if (action === "delete") {
      const capError = await requireAuthorization("knowledge", "delete");
      if (capError) return capError;
      const result = await deleteFolder(body.id);
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "merge") {
      // The folder is deleted at the end, so this is a delete-level action.
      const capError = await requireAuthorization("knowledge", "delete");
      if (capError) return capError;
      const result = await mergeFolder(body.id, body.targetFolderId);
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json(
      { success: false, error: "INVALID_ACTION" },
      { status: 400 },
    );
  } catch (error) {
    return folderErrorResponse(error, "Knowledge folders POST Error");
  }
}
