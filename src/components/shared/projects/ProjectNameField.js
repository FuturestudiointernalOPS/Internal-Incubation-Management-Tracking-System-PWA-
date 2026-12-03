"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Star, FolderKanban, Plus, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/hooks/useApi";

/**
 * ProjectNameField — the "project name" of the new-project form, with every
 * existing ImpactOS project in a drop-down.
 *
 * The person's favourite projects (the ones they work on most, ranked by the
 * server) come first; typing letters narrows the list (case and accents
 * ignored). Picking an existing project selects it — the form then JOINS it
 * instead of creating a duplicate. Typing a new name keeps the "create" mode.
 *
 * Shared by the staff and admin spaces. Reads GET /api/projects/catalog.
 *
 * Props:
 *   value             — the typed name
 *   onChange(text)    — the typed name changed (clears a picked project)
 *   selectedProject   — the picked existing project, or null
 *   onSelectProject(project | null)
 */

const EMPTY = [];
const pickCatalog = (payload) => (payload?.success ? payload.projects || EMPTY : EMPTY);

/** Lower-case, accents removed: "Équipe" and "equipe" match. */
export function normalizeForSearch(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** The catalog narrowed to `query` (anywhere in the name), order kept. */
export function filterCatalog(projects, query) {
  const needle = normalizeForSearch(query);
  if (!needle) return projects;
  return projects.filter((project) => normalizeForSearch(project.name).includes(needle));
}

export default function ProjectNameField({ value, onChange, selectedProject, onSelectProject, id }) {
  const { t } = useI18n();
  const generatedId = useId();
  const inputId = id || `project-name-${generatedId}`;
  const listId = `${inputId}-list`;
  const rootRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [requested, setRequested] = useState(false);

  // The catalog is read the first time the field is used, then kept.
  const { data: catalog, loading } = useApi(requested ? "/api/projects/catalog" : null, {
    defaultValue: EMPTY,
    transform: pickCatalog,
  });

  const matches = filterCatalog(catalog, selectedProject ? "" : value);
  const favorites = matches.filter((project) => project.favorite);
  const others = matches.filter((project) => !project.favorite);
  const typed = String(value || "").trim();
  const exactMatch = catalog.some(
    (project) => normalizeForSearch(project.name) === normalizeForSearch(typed),
  );
  const offerCreate = typed.length > 0 && !exactMatch && !selectedProject;
  // One flat list for the keyboard: favourites, then the rest.
  const ordered = [...favorites, ...others];

  useEffect(() => {
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, []);

  const openList = () => {
    setRequested(true);
    setOpen(true);
  };

  const choose = (project) => {
    onSelectProject(project);
    onChange(project.name);
    setOpen(false);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openList();
      setHighlight((current) => Math.min(current + 1, Math.max(ordered.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      if (open && ordered[highlight]) {
        event.preventDefault();
        choose(ordered[highlight]);
      } else {
        setOpen(false);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  };

  const renderOption = (project, index) => (
    <li
      key={project.id}
      role="option"
      aria-selected={index === highlight}
      onMouseEnter={() => setHighlight(index)}
      onMouseDown={(event) => {
        event.preventDefault();
        choose(project);
      }}
      className={`flex items-center gap-2 px-3 py-2 cursor-pointer ${index === highlight ? "bg-tertiary" : ""}`}
    >
      {project.favorite ? (
        <Star className="w-3.5 h-3.5 shrink-0 text-[var(--brand-orange)] fill-current" />
      ) : (
        <FolderKanban className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
      )}
      <span className="flex-1 text-xs font-bold text-[var(--text-primary)] truncate">{project.name}</span>
      {project.isMember && (
        <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-emerald-500">
          {t("common.projectPicker.member")}
        </span>
      )}
    </li>
  );

  return (
    <div ref={rootRef} className="relative">
      <label htmlFor={inputId} className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] block mb-1">
        {t("adminMisc.projectsList.projectNameRequired")}
      </label>
      <input
        id={inputId}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        autoComplete="off"
        value={value}
        onFocus={openList}
        onChange={(event) => {
          if (selectedProject) onSelectProject(null);
          onChange(event.target.value);
          setHighlight(0);
          openList();
        }}
        onKeyDown={onKeyDown}
        placeholder={t("adminMisc.projectsList.projectNameExample")}
        className="w-full bg-primary border border-[var(--border-primary)] rounded-lg px-3 py-2.5 text-xs font-bold outline-none focus:border-[var(--brand-orange)] transition-all"
      />

      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-[600] mt-1 w-full max-h-64 overflow-y-auto rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] shadow-xl py-1"
        >
          {offerCreate && (
            <li
              role="option"
              aria-selected={false}
              onMouseDown={(event) => {
                event.preventDefault();
                setOpen(false);
              }}
              className="flex items-center gap-2 px-3 py-2 cursor-pointer text-xs font-bold text-[var(--brand-orange)] border-b border-[var(--border-primary)]"
            >
              <Plus className="w-3.5 h-3.5" />
              {t("common.projectPicker.createNew", { name: typed })}
            </li>
          )}
          {loading && catalog.length === 0 ? (
            <li className="px-3 py-2 text-[10px] text-[var(--text-secondary)]">{t("common.loading")}</li>
          ) : ordered.length === 0 ? (
            !offerCreate && (
              <li className="px-3 py-2 text-[10px] text-[var(--text-secondary)]">{t("common.projectPicker.empty")}</li>
            )
          ) : (
            <>
              {favorites.length > 0 && (
                <li role="presentation" className="px-3 pt-2 pb-1 text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
                  {t("common.projectPicker.favorites")}
                </li>
              )}
              {favorites.map((project, index) => renderOption(project, index))}
              {others.length > 0 && (
                <li role="presentation" className="px-3 pt-2 pb-1 text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
                  {t("common.projectPicker.allProjects")}
                </li>
              )}
              {others.map((project, index) => renderOption(project, favorites.length + index))}
            </>
          )}
        </ul>
      )}

      {selectedProject && (
        <p className="mt-2 flex items-start gap-1.5 text-[10px] font-medium text-emerald-500">
          <Check className="w-3.5 h-3.5 shrink-0 mt-px" />
          {selectedProject.isMember
            ? t("common.projectPicker.alreadyMember")
            : t("common.projectPicker.willJoin")}
        </p>
      )}
    </div>
  );
}
