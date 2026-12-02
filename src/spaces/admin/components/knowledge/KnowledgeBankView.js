"use client";

import { useState } from "react";
import { BookOpen, Search } from "lucide-react";
import { useDialogs } from "@/components/ui/DialogProvider";
import { uploadFile } from "@/lib/storage";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/hooks/useApi";
import {
  ALL_FOLDERS,
  EMPTY_LIBRARY,
  FOLDERS_URL,
  KNOWLEDGE_URL,
  NEW_FOLDER_OPTION,
  defaultFolderOf,
  explainFolderError,
  pickKnowledgeLibrary,
  postJson,
} from "./lib";
import DocumentGrid from "./DocumentGrid";
import DocumentViewer from "./DocumentViewer";
import FolderPanel from "./FolderPanel";
import FolderDialog from "./FolderDialog";
import KnowledgeHeader from "./KnowledgeHeader";
import MoveDialog from "./MoveDialog";
import NotificationToast from "./NotificationToast";
import CreateDocumentModal from "./CreateDocumentModal";
import EditDocumentModal from "./EditDocumentModal";

/**
 * KNOWLEDGE BANK — the screen.
 *
 * Documents live in exactly one flat folder. A folder's whole contents can be
 * moved into another folder, which deletes the emptied source folder.
 */
export default function KnowledgeBankView() {
  const { t } = useI18n();
  const { confirm, alert } = useDialogs();
  const {
    data: library,
    loading,
    refresh: refreshLibrary,
  } = useApi(KNOWLEDGE_URL, {
    defaultValue: EMPTY_LIBRARY,
    transform: pickKnowledgeLibrary,
  });

  const { notes: allNotes, folders } = library;

  const [viewingNote, setViewingNote] = useState(null);
  const [activeFolderId, setActiveFolderId] = useState(ALL_FOLDERS);
  const [selectedIds, setSelectedIds] = useState([]);
  const [activeTab, setLibraryTab] = useState("active");
  const [search, setSearch] = useState("");
  const [notification, setNotification] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const [showCreate, setShowCreate] = useState(null);
  const [editingNote, setEditingNote] = useState(null);
  const [folderDialog, setFolderDialog] = useState(null);
  const [moveDialog, setMoveDialog] = useState(null);

  const activeFileUrl = viewingNote?.files?.[0]?.url ?? null;

  const notify = (type, message) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const defaultFolder = defaultFolderOf(folders);
  const folderOptions = folders.map((folder) => ({
    value: String(folder.id),
    label: folder.name,
  }));

  const activeFolder =
    folders.find((folder) => String(folder.id) === String(activeFolderId)) ||
    null;

  const visibleNotes = allNotes.filter(
    (note) =>
      activeFolderId === ALL_FOLDERS ||
      String(note.folder_id) === String(activeFolderId),
  );
  const tabNotes = visibleNotes.filter((note) =>
    activeTab === "archive" ? !!note.is_archived : !note.is_archived,
  );
  const filteredNotes = tabNotes.filter((note) =>
    note.title.toLowerCase().includes(search.toLowerCase()),
  );

  const moveCandidates = moveDialog
    ? folders
        .filter(
          (folder) =>
            String(folder.id) !== String(moveDialog.sourceFolderId ?? ""),
        )
        .map((folder) => ({ value: String(folder.id), label: folder.name }))
    : [];

  const toggleSelected = (id) => {
    setSelectedIds((previous) =>
      previous.includes(String(id))
        ? previous.filter((value) => value !== String(id))
        : [...previous, String(id)],
    );
  };

  const selectFolder = (id) => {
    setActiveFolderId(id);
    setSelectedIds([]);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    setSelectedIds([]);
  };

  const openCreate = () => {
    const preset =
      activeFolderId === ALL_FOLDERS
        ? (defaultFolder ? String(defaultFolder.id) : "")
        : String(activeFolderId);
    setShowCreate({ preset });
  };

  const openMoveDialog = (ids, sourceFolderId = null) =>
    setMoveDialog({ ids: ids.map(String), sourceFolderId });

  const openMoveForSelection = () => {
    const selectedNotes = allNotes.filter((note) =>
      selectedIds.includes(String(note.id)),
    );
    const sameFolder = selectedNotes.every(
      (note) =>
        String(note.folder_id) === String(selectedNotes[0]?.folder_id),
    );
    openMoveDialog(
      selectedIds,
      sameFolder ? selectedNotes[0]?.folder_id : null,
    );
  };

  const openMergeDialog = (folder) => {
    const hasAnotherFolder = folders.some(
      (candidate) => String(candidate.id) !== String(folder.id),
    );
    if (!hasAnotherFolder) {
      alert({ message: t("adminMisc.knowledge.noOtherFolders") });
      return;
    }
    setMoveDialog({ merge: folder, sourceFolderId: folder.id });
  };

  const uploadStaged = async (stagedFiles) => {
    const uploaded = [];
    for (const file of stagedFiles) {
      const path = `knowledge/${Date.now()}_${file.name}`;
      const result = await uploadFile("knowledge", path, file);
      if (result.success) {
        uploaded.push({ name: file.name, url: result.url });
      } else {
        throw new Error(
          t("adminMisc.knowledge.uploadFailedFor", {
            name: file.name,
            error: result.error,
          }),
        );
      }
    }
    return uploaded;
  };

  const handleCreateDocument = async (form) => {
    setIsSaving(true);
    try {
      const files = await uploadStaged(form.stagedFiles);
      const folderPayload =
        form.folderId === NEW_FOLDER_OPTION
          ? { newFolderName: form.newFolderName.trim() }
          : { folderId: form.folderId };

      const { data } = await postJson(KNOWLEDGE_URL, {
        title: form.title,
        description: form.description,
        files,
        ...folderPayload,
      });
      if (!data.success) return explainFolderError(t, data.error);

      notify("success", t("adminMisc.knowledge.deployedSuccessfully"));
      if (data.folderId) setActiveFolderId(String(data.folderId));
      setLibraryTab("active");
      refreshLibrary();
      setShowCreate(false);
      return null;
    } catch (error) {
      console.error("Deployment Error:", error);
      return error.message || t("adminMisc.knowledge.folderActionFailed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateDocument = async (form) => {
    setIsSaving(true);
    try {
      const files = await uploadStaged(form.stagedFiles);
      const { data } = await postJson(
        KNOWLEDGE_URL,
        {
          action: "edit",
          id: editingNote.id,
          title: form.title,
          description: form.description,
          folderId: form.folderId,
          files,
        },
        "PATCH",
      );
      if (!data.success) {
        return explainFolderError(t, data.error);
      }

      notify("success", t("adminMisc.knowledge.updatedSuccessfully"));
      setViewingNote((current) =>
        current && current.id === editingNote.id
          ? {
              ...current,
              title: form.title,
              description: form.description,
              folder_id: Number(form.folderId),
              folder_name:
                folders.find(
                  (folder) => String(folder.id) === String(form.folderId),
                )?.name ?? current.folder_name,
            }
          : current,
      );
      setEditingNote(null);
      refreshLibrary();
      return null;
    } catch {
      return t("adminMisc.knowledge.updateFailed");
    } finally {
      setIsSaving(false);
    }
  };

  const handleArchiveToggle = async (id, currentArchiveState) => {
    try {
      const { response } = await postJson(
        KNOWLEDGE_URL,
        {
          action: "archive",
          id,
          is_archived: !currentArchiveState,
        },
        "PATCH",
      );
      if (response.ok) {
        notify(
          "success",
          currentArchiveState
            ? t("adminMisc.knowledge.restoredFromArchive")
            : t("adminMisc.knowledge.movedToArchive"),
        );
        if (viewingNote?.id === id) setViewingNote(null);
        refreshLibrary();
      }
    } catch {
      notify("error", t("adminMisc.knowledge.syncFailure"));
    }
  };

  const handleDeleteDocument = async (id) => {
    if (
      !(await confirm({
        message: t("adminMisc.knowledge.deleteDocumentConfirm"),
        tone: "danger",
      }))
    ) {
      return;
    }

    try {
      const { response } = await postJson(KNOWLEDGE_URL, { id }, "DELETE");
      if (response.ok) {
        notify("success", t("adminMisc.knowledge.decommissioned"));
        if (viewingNote?.id === id) setViewingNote(null);
        setSelectedIds((previous) =>
          previous.filter((value) => value !== String(id)),
        );
        refreshLibrary();
      }
    } catch {
      notify("error", t("adminMisc.knowledge.deletionFailed"));
    }
  };

  const handleFolderSubmit = async (name) => {
    const isRename = folderDialog.mode === "rename";
    try {
      const { data } = await postJson(FOLDERS_URL, {
        action: isRename ? "rename" : "create",
        id: folderDialog.folder?.id,
        name,
      });
      if (!data.success) return explainFolderError(t, data.error);

      notify(
        "success",
        isRename
          ? t("adminMisc.knowledge.folderRenamed")
          : t("adminMisc.knowledge.folderCreated"),
      );
      if (!isRename && data.folder?.id) {
        setActiveFolderId(String(data.folder.id));
      }
      setFolderDialog(null);
      refreshLibrary();
      return null;
    } catch {
      return t("adminMisc.knowledge.folderActionFailed");
    }
  };

  const handleDeleteFolder = async (folder) => {
    const totalDocuments = Number(
      folder.total_document_count ?? folder.document_count,
    );
    if (totalDocuments > 0) {
      await alert({
        message: t("adminMisc.knowledge.folderNotEmptyHint", {
          count: totalDocuments,
        }),
      });
      return;
    }

    if (
      !(await confirm({
        message: t("adminMisc.knowledge.deleteFolderConfirm", {
          name: folder.name,
        }),
        tone: "danger",
      }))
    ) {
      return;
    }

    try {
      const { data } = await postJson(FOLDERS_URL, {
        action: "delete",
        id: folder.id,
      });
      if (!data.success) {
        await alert({
          message:
            data.error === "FOLDER_NOT_EMPTY"
              ? t("adminMisc.knowledge.folderNotEmptyHint", {
                  count: data.documentCount ?? 0,
                })
              : explainFolderError(t, data.error),
        });
        return;
      }
      notify("success", t("adminMisc.knowledge.folderDeleted"));
      if (String(activeFolderId) === String(folder.id)) {
        setActiveFolderId(ALL_FOLDERS);
      }
      refreshLibrary();
    } catch {
      notify("error", t("adminMisc.knowledge.folderActionFailed"));
    }
  };

  const handleMoveSubmit = async (targetId) => {
    try {
      if (moveDialog.merge) {
        const { data } = await postJson(FOLDERS_URL, {
          action: "merge",
          id: moveDialog.merge.id,
          targetFolderId: targetId,
        });
        if (!data.success) return explainFolderError(t, data.error);

        notify(
          "success",
          t("adminMisc.knowledge.folderMerged", { count: data.moved || 0 }),
        );
        if (String(activeFolderId) === String(moveDialog.merge.id)) {
          setActiveFolderId(String(targetId));
        }
        if (String(viewingNote?.folder_id) === String(moveDialog.merge.id)) {
          setViewingNote(null);
        }
      } else {
        const ids = moveDialog.ids || [];
        const { data } = await postJson(
          KNOWLEDGE_URL,
          { action: "move", ids, folderId: targetId },
          "PATCH",
        );
        if (!data.success) return explainFolderError(t, data.error);

        notify(
          "success",
          t("adminMisc.knowledge.documentMoved", {
            count: data.moved || ids.length,
          }),
        );
        if (viewingNote && ids.includes(String(viewingNote.id))) {
          setViewingNote(null);
        }
        setSelectedIds([]);
      }
      setMoveDialog(null);
      refreshLibrary();
      return null;
    } catch {
      return t("adminMisc.knowledge.folderActionFailed");
    }
  };

  return (
    <>
      <NotificationToast
        notification={notification}
        onDismiss={() => setNotification(null)}
      />

      <div className="space-y-10 pb-20 animate-in text-left">
        <KnowledgeHeader
          activeTab={activeTab}
          onNewFolder={() => setFolderDialog({ mode: "create" })}
          onToggleArchive={() =>
            setLibraryTab(activeTab === "active" ? "archive" : "active")
          }
          onCreate={openCreate}
        />

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
          <div className="xl:col-span-3">
            {viewingNote ? (
              <DocumentViewer
                note={viewingNote}
                activeFileUrl={activeFileUrl}
                onMove={() =>
                  openMoveDialog([viewingNote.id], viewingNote.folder_id)
                }
                onEdit={() => setEditingNote(viewingNote)}
                onArchiveToggle={() =>
                  handleArchiveToggle(viewingNote.id, viewingNote.is_archived)
                }
                onDelete={() => handleDeleteDocument(viewingNote.id)}
                onClose={() => setViewingNote(null)}
              />
            ) : tabNotes.length === 0 ? (
              <div className="card py-40 flex flex-col items-center justify-center text-center opacity-40 border-dashed">
                <BookOpen className="w-16 h-16 mb-4" />
                <h3 className="text-xl font-bold uppercase">
                  {t("adminMisc.knowledge.selectNode")}
                </h3>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="card py-40 flex flex-col items-center justify-center text-center opacity-40 border-dashed">
                <Search className="w-16 h-16 mb-4" />
                <h3 className="text-xl font-bold uppercase">
                  {t("adminMisc.knowledge.libraryEmpty")}
                </h3>
              </div>
            ) : (
              <DocumentGrid
                title={
                  activeFolder
                    ? activeFolder.name
                    : t("adminMisc.knowledge.allDocuments")
                }
                notes={filteredNotes}
                selectedIds={selectedIds}
                onToggleSelected={toggleSelected}
                onOpen={setViewingNote}
                onMoveSelected={openMoveForSelection}
                onClearSelection={() => setSelectedIds([])}
              />
            )}
          </div>

          <div className="xl:col-span-1 space-y-6">
            <FolderPanel
              folders={folders}
              totalDocuments={allNotes.filter((note) => !note.is_archived).length}
              activeFolderId={activeFolderId}
              activeFolder={activeFolder}
              search={search}
              loading={loading}
              onSelectFolder={selectFolder}
              onNewFolder={() => setFolderDialog({ mode: "create" })}
              onRenameFolder={(folder) =>
                setFolderDialog({ mode: "rename", folder })
              }
              onMergeFolder={openMergeDialog}
              onDeleteFolder={handleDeleteFolder}
              onSearchChange={handleSearchChange}
            />
          </div>
        </div>
      </div>

      {showCreate && (
        <CreateDocumentModal
          folderOptions={folderOptions}
          presetFolderId={showCreate.preset}
          saving={isSaving}
          onClose={() => setShowCreate(false)}
          onSubmit={handleCreateDocument}
        />
      )}

      {editingNote && (
        <EditDocumentModal
          note={editingNote}
          folderOptions={folderOptions}
          presetFolderId={
            editingNote.folder_id != null
              ? String(editingNote.folder_id)
              : defaultFolder
                ? String(defaultFolder.id)
                : ""
          }
          saving={isSaving}
          onClose={() => setEditingNote(null)}
          onSubmit={handleUpdateDocument}
        />
      )}

      {folderDialog && (
        <FolderDialog
          dialog={folderDialog}
          onClose={() => setFolderDialog(null)}
          onSubmit={handleFolderSubmit}
        />
      )}

      {moveDialog && (
        <MoveDialog
          dialog={moveDialog}
          candidates={moveCandidates}
          onClose={() => setMoveDialog(null)}
          onSubmit={handleMoveSubmit}
        />
      )}
    </>
  );
}
