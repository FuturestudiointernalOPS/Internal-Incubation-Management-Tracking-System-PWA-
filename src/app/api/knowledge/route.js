import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import {
  requireAuthorization,
  requireAnyAuthorization,
} from "@/models/authorization/index";
import {
  createKnowledgeNote,
  createKnowledgeAttachment,
  listKnowledgeNotes,
  listKnowledgeAttachments,
  archiveKnowledgeNote,
  updateKnowledgeNote,
  insertKnowledgeAttachment,
  deleteKnowledgeNote,
} from "@/models/forms";
import {
  listFolders,
  resolveDocumentFolder,
  moveDocuments,
  getFolderOrThrow,
  ensureKnowledgeSchema,
  KnowledgeFolderError,
  KNOWLEDGE_FOLDER_ERROR,
} from "@/services/knowledge/folders";
export const dynamic = "force-dynamic";

// Body parser size limit for file uploads
// Next.js App Router uses route segment config exports
export const maxDuration = 30;

/**
 * KNOWLEDGE BANK API — OPERATIONAL INTELLIGENCE
 *
 * Every document (note) belongs to exactly one flat folder. Documents written
 * without a folder — the program-creation wizard does this — land in the
 * default folder. Folder management itself lives in /api/knowledge/folders.
 */

const FOLDER_ERROR_STATUS = {
  [KNOWLEDGE_FOLDER_ERROR.INVALID_NAME]: 400,
  [KNOWLEDGE_FOLDER_ERROR.NAME_TAKEN]: 409,
  [KNOWLEDGE_FOLDER_ERROR.NOT_FOUND]: 404,
  [KNOWLEDGE_FOLDER_ERROR.NOT_EMPTY]: 409,
  [KNOWLEDGE_FOLDER_ERROR.INVALID_MOVE]: 400,
};

function knowledgeErrorResponse(error, context) {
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
    {
      success: false,
      error: error.message,
      stack:
        process.env.NODE_ENV === "development" ? error.stack : undefined,
    },
    { status: 500 },
  );
}

export async function POST(req) {
  try {
    await initDb();
    // A knowledge note is also created inline by the program-creation wizard
    // (the concept note), so `programs.create` is an accepted alternative — the
    // wizard must not 403 on a delegated creator.
    const capError = await requireAnyAuthorization([
      { module: "knowledge", capability: "create" },
      { module: "programs", capability: "create" },
    ]);
    if (capError) return capError;
    const body = await req.json();
    const { title, description, files, folderId, newFolderName } = body;

    console.log("--- KNOWLEDGE POST START ---", {
      title,
      filesCount: files?.length,
      folderId,
      newFolderName,
    });

    // 1. Resolve the folder (existing id, a folder created on the spot, or the
    //    default folder). Nothing is written before this succeeds.
    const folder = await resolveDocumentFolder({ folderId, newFolderName });

    // 2. Insert Metadata
    const noteResult = await createKnowledgeNote({
      title,
      description,
      url: "[]",
      folderId: folder.id,
    });

    // Extract ID safely for BigInt compatibility
    const noteId = noteResult.rows[0]?.id;
    if (!noteId) {
      throw new Error("Failed to retrieve generated ID from Supabase");
    }

    console.log("Note Created with ID:", noteId, "folder:", folder.id);

    // 3. Insert File Associations
    if (files && Array.isArray(files) && files.length > 0) {
      for (const file of files) {
        await createKnowledgeAttachment(noteId, file.name, file.url);
        console.log("Attached File:", file.name);
      }
    }

    return NextResponse.json({
      success: true,
      id: noteId,
      folderId: folder.id,
      folderName: folder.name,
    });
  } catch (error) {
    return knowledgeErrorResponse(error, "CRITICAL KNOWLEDGE ERROR");
  }
}

export async function GET() {
  try {
    await initDb();
    // The new-program wizard reads the Knowledge Bank to link a concept note.
    // A delegated program creator must be able to read it, exactly as they may
    // read the staff directory and the program vocabulary.
    const capError = await requireAnyAuthorization([
      { module: "knowledge", capability: "view" },
      { module: "programs", capability: "create" },
    ]);
    if (capError) return capError;
    // The folder list also ensures the schema; read it first so the notes join
    // cannot run against a database that has not been migrated yet.
    const folders = await listFolders();
    const notesResult = await listKnowledgeNotes();
    const filesResult = await listKnowledgeAttachments();

    const notes = notesResult.rows;
    const files = filesResult.rows;

    const processed = notes.map((note) => ({
      ...note,
      // Ensure BigInt comparison is string-safe
      files: files
        .filter((file) => String(file.note_id) === String(note.id))
        .map((file) => ({
          id: file.id,
          name: file.name,
          url: file.url,
        })),
    }));

    return NextResponse.json({
      success: true,
      conceptNotes: processed,
      folders,
    });
  } catch (error) {
    return knowledgeErrorResponse(error, "Knowledge GET Error");
  }
}

export async function PATCH(req) {
  try {
    await initDb();
    const capError = await requireAuthorization("knowledge", "edit");
    if (capError) return capError;
    await ensureKnowledgeSchema();
    const body = await req.json();
    const { id, action } = body;

    if (action === "archive") {
      const { is_archived } = body;
      await archiveKnowledgeNote(id, is_archived);
      return NextResponse.json({ success: true });
    }

    if (action === "move") {
      const { ids, folderId } = body;
      const result = await moveDocuments(ids ?? id, folderId);
      return NextResponse.json({ success: true, ...result });
    }

    if (action === "edit") {
      const { title, description, files, folderId } = body;
      const targetFolderId =
        folderId == null || folderId === "" ? null : folderId;
      if (targetFolderId != null) {
        await getFolderOrThrow(targetFolderId);
      }
      await updateKnowledgeNote(id, title, description, targetFolderId);

      // Insert new File Associations if present
      if (files && Array.isArray(files) && files.length > 0) {
        for (const file of files) {
          await insertKnowledgeAttachment(id, file.name, file.url);
        }
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { success: false, error: "INVALID_ACTION" },
      { status: 400 },
    );
  } catch (error) {
    return knowledgeErrorResponse(error, "Knowledge PATCH Error");
  }
}

export async function DELETE(req) {
  try {
    await initDb();
    const capError = await requireAuthorization("knowledge", "delete");
    if (capError) return capError;
    const { id } = await req.json();
    await deleteKnowledgeNote(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    return knowledgeErrorResponse(error, "Knowledge DELETE Error");
  }
}
