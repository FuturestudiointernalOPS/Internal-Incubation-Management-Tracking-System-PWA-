import { filterCatalog, normalizeForSearch } from "@/components/shared/projects/ProjectNameField";

describe("ProjectNameField — narrowing the project list as letters are typed", () => {
  const catalog = [
    { id: "1", name: "Équipe Incubation", favorite: true },
    { id: "2", name: "Pilot LMS", favorite: false },
    { id: "3", name: "Cohorte 5", favorite: false },
  ];

  it("matches letters anywhere, ignoring case and accents", () => {
    expect(filterCatalog(catalog, "equipe").map((project) => project.id)).toEqual(["1"]);
    expect(filterCatalog(catalog, "lms").map((project) => project.id)).toEqual(["2"]);
    expect(filterCatalog(catalog, "o").map((project) => project.id)).toEqual(["1", "2", "3"]);
  });

  it("keeps the server order (favourites first) and shows everything when empty", () => {
    expect(filterCatalog(catalog, "")).toBe(catalog);
  });

  it("normalises text", () => {
    expect(normalizeForSearch("  Équipe ")).toBe("equipe");
  });
});
