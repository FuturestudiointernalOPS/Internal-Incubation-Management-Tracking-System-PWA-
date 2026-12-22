/**
 * CRM project list import — Google sheet helper tests.
 */

const { parseGoogleSheetUrl, fetchGoogleSheetXlsx } = require("@/lib/googleSheetExport");

describe("parseGoogleSheetUrl", () => {
  test("accepts docs.google.com spreadsheet URL and extracts gid", () => {
    expect(
      parseGoogleSheetUrl("https://docs.google.com/spreadsheets/d/abc_DEF-123/edit#gid=456"),
    ).toEqual({ sheetId: "abc_DEF-123", gid: "456" });
  });

  test("rejects non-google host", () => {
    expect(parseGoogleSheetUrl("https://evil.com/spreadsheets/d/abc/edit")).toBeNull();
  });

  test("rejects invalid url", () => {
    expect(parseGoogleSheetUrl("not a url")).toBeNull();
  });
});

describe("fetchGoogleSheetXlsx", () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  test("private/non-public sheet (HTML response) throws sheetNotPublic key", async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      headers: new Map([["content-type", "text/html; charset=utf-8"]]),
      arrayBuffer: async () => Buffer.from("<html>Sign in</html>"),
    }));

    await expect(
      fetchGoogleSheetXlsx("https://docs.google.com/spreadsheets/d/abc123/edit"),
    ).rejects.toMatchObject({ code: "crm.projectLists.import.errors.sheetNotPublic" });
  });

  test("non-google host is rejected before fetch", async () => {
    global.fetch = jest.fn();
    await expect(fetchGoogleSheetXlsx("https://example.com/x.xlsx")).rejects.toMatchObject({
      code: "crm.projectLists.import.errors.sheetLinkInvalid",
    });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  test("broken link (non-ok) throws translated error key", async () => {
    global.fetch = jest.fn(async () => ({
      ok: false,
      status: 404,
      headers: new Map([["content-type", "text/plain"]]),
      arrayBuffer: async () => Buffer.from("not found"),
    }));

    await expect(
      fetchGoogleSheetXlsx("https://docs.google.com/spreadsheets/d/abc123/edit"),
    ).rejects.toMatchObject({ code: "crm.projectLists.import.errors.sheetNotPublic" });
  });
});
