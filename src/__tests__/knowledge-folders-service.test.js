const mockStore = {
  ensureKnowledgeFoldersSchema: jest.fn(async () => true),
  selectFoldersWithCounts: jest.fn(),
  selectFolderById: jest.fn(),
  selectFolderByName: jest.fn(),
  insertFolder: jest.fn(),
  updateFolderName: jest.fn(),
  deleteFolderRow: jest.fn(),
  countDocumentsInFolder: jest.fn(),
  updateNotesFolder: jest.fn(),
  moveAllNotesToFolder: jest.fn(),
};

jest.mock("@/models/knowledgeFoldersStore", () => mockStore);

const {
  createFolder,
  deleteFolder,
  mergeFolder,
  moveDocuments,
  resolveDocumentFolder,
  KnowledgeFolderError,
} = require("@/services/knowledge/folders");

const row = (id, name) => ({ id, name });

beforeEach(() => {
  jest.clearAllMocks();
});

describe("knowledge folders — decisions", () => {
  test("trims and collapses a folder name before saving", async () => {
    mockStore.selectFolderByName.mockResolvedValue({ rows: [] });
    mockStore.insertFolder.mockResolvedValue({ rows: [{ id: 7 }] });

    const result = await createFolder({ name: "  Startup   Legal  " });

    expect(mockStore.insertFolder).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Startup Legal" }),
    );
    expect(result).toEqual({ id: 7, name: "Startup Legal" });
  });

  test("refuses an empty name", async () => {
    await expect(createFolder({ name: "   " })).rejects.toMatchObject({
      code: "INVALID_FOLDER_NAME",
    });
    expect(mockStore.insertFolder).not.toHaveBeenCalled();
  });

  test("refuses a duplicate name, case-insensitively", async () => {
    mockStore.selectFolderByName.mockResolvedValue({ rows: [row(3, "Finance")] });

    await expect(createFolder({ name: "finance" })).rejects.toBeInstanceOf(
      KnowledgeFolderError,
    );
    await expect(createFolder({ name: "finance" })).rejects.toMatchObject({
      code: "FOLDER_NAME_TAKEN",
    });
    expect(mockStore.insertFolder).not.toHaveBeenCalled();
  });

  test("refuses to delete a folder that still holds documents", async () => {
    mockStore.selectFolderById.mockResolvedValue({ rows: [row(3, "Finance")] });
    mockStore.countDocumentsInFolder.mockResolvedValue({ rows: [{ count: 4 }] });

    await expect(deleteFolder(3)).rejects.toMatchObject({
      code: "FOLDER_NOT_EMPTY",
      documentCount: 4,
    });
    expect(mockStore.deleteFolderRow).not.toHaveBeenCalled();
  });

  test("deletes an empty folder", async () => {
    mockStore.selectFolderById.mockResolvedValue({ rows: [row(3, "Finance")] });
    mockStore.countDocumentsInFolder.mockResolvedValue({ rows: [{ count: 0 }] });

    await expect(deleteFolder(3)).resolves.toEqual({ id: 3, deleted: true });
    expect(mockStore.deleteFolderRow).toHaveBeenCalledWith(3);
  });

  test("merging moves every document into the target, then deletes the source", async () => {
    mockStore.selectFolderById.mockImplementation(async (id) =>
      id === 1 ? { rows: [row(1, "Old")] } : { rows: [row(2, "New")] },
    );
    mockStore.moveAllNotesToFolder.mockResolvedValue({ rowsAffected: 5 });

    await expect(mergeFolder(1, 2)).resolves.toEqual({
      moved: 5,
      targetFolderId: 2,
      deletedFolderId: 1,
    });
    expect(mockStore.moveAllNotesToFolder).toHaveBeenCalledWith(1, 2);
    expect(mockStore.deleteFolderRow).toHaveBeenCalledWith(1);
  });

  test("merging a folder into itself is refused", async () => {
    mockStore.selectFolderById.mockResolvedValue({ rows: [row(1, "Same")] });

    await expect(mergeFolder(1, 1)).rejects.toMatchObject({
      code: "INVALID_MOVE",
    });
    expect(mockStore.moveAllNotesToFolder).not.toHaveBeenCalled();
    expect(mockStore.deleteFolderRow).not.toHaveBeenCalled();
  });

  test("moving documents deduplicates ids and targets an existing folder", async () => {
    mockStore.selectFolderById.mockResolvedValue({ rows: [row(9, "Target")] });
    mockStore.updateNotesFolder.mockResolvedValue({ rowsAffected: 2 });

    const result = await moveDocuments(["4", 4, 5, "nope"], 9);

    expect(mockStore.updateNotesFolder).toHaveBeenCalledWith([4, 5], 9);
    expect(result).toEqual({ moved: 2, folderId: 9 });
  });

  test("a document without a folder falls back to the default folder", async () => {
    mockStore.selectFolderByName.mockResolvedValue({ rows: [row(1, "General")] });

    await expect(resolveDocumentFolder({})).resolves.toEqual(row(1, "General"));
  });

  test("a new folder name is created on the spot", async () => {
    mockStore.selectFolderByName.mockResolvedValue({ rows: [] });
    mockStore.insertFolder.mockResolvedValue({ rows: [{ id: 11 }] });

    await expect(
      resolveDocumentFolder({ newFolderName: "Policies" }),
    ).resolves.toEqual({ id: 11, name: "Policies" });
  });
});
