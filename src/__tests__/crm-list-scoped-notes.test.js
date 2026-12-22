/** @jest-environment node */
import fs from "fs";
import path from "path";

describe("ScopedNotes compatibility", () => {
  test("ScopedNotes without new prop still calls venture URL by default", () => {
    const src = fs.readFileSync(path.join(process.cwd(), "src/components/shared/ventures/console/ScopedNotes.js"), "utf8");
    expect(src).toContain("apiBase");
    expect(src).toContain("/api/ventures/${ventureId}/notes");
    // default path remains
    expect(src).toContain("const base = apiBase || (ventureId ? `/api/ventures/${ventureId}/notes` : null);");
  });
});
