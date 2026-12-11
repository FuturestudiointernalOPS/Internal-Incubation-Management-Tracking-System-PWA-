"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X, UserRound } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * StaffPicker — search ImpactOS staff by name OR email, as you type.
 *
 * One letter is enough: the list shows the staff whose name or address CONTAINS
 * what was typed, with the matching letters highlighted. Arrow keys move, Enter
 * picks, Escape closes.
 *
 * Shared by the staff and admin spaces (project leads, collaborators, task
 * assignees). Reads GET /api/people/search?scope=staff&q=…
 *
 * Props:
 *   multiple     — pick several people (chips) instead of one
 *   value        — multiple: [{ cid, name, email }]; single: { cid, name, email } | null
 *   onChange     — receives the new value, in the same shape
 *   excludeCids  — people never offered (e.g. already chosen elsewhere)
 *   placeholder, label, labelClassName, id, disabled
 */

const DEBOUNCE_MS = 180;

/** The text with every occurrence of `term` wrapped in <mark>, case-insensitive. */
function Highlight({ text, term }) {
  const value = String(text || "");
  const needle = String(term || "").trim().toLowerCase();
  if (!needle) return value;
  const parts = [];
  const lower = value.toLowerCase();
  let start = 0;
  let index = lower.indexOf(needle);
  while (index !== -1) {
    if (index > start) parts.push(value.slice(start, index));
    parts.push(
      <mark key={index} className="bg-brand-orange/20 text-[var(--text-primary)] rounded px-0.5">
        {value.slice(index, index + needle.length)}
      </mark>,
    );
    start = index + needle.length;
    index = lower.indexOf(needle, start);
  }
  if (start < value.length) parts.push(value.slice(start));
  return parts;
}

export default function StaffPicker({
  multiple = false,
  value,
  onChange,
  excludeCids = [],
  placeholder,
  label,
  labelClassName = "text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)] block mb-1",
  id,
  disabled = false,
}) {
  const { t } = useI18n();
  const generatedId = useId();
  const inputId = id || `staff-picker-${generatedId}`;
  const listId = `${inputId}-list`;
  const rootRef = useRef(null);

  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [highlight, setHighlight] = useState(0);

  const selectedList = multiple ? (Array.isArray(value) ? value : []) : value ? [value] : [];
  const hidden = new Set([...excludeCids, ...selectedList.map((person) => person.cid)].map(String));
  const options = results.filter((person) => !hidden.has(String(person.cid)));
  const term = query.trim();

  // Search as the person types (debounced); a newer keystroke cancels the older read.
  useEffect(() => {
    if (!open || !term) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const response = await fetch(
          `/api/people/search?scope=staff&q=${encodeURIComponent(term)}`,
          { signal: controller.signal },
        );
        const payload = await response.json();
        setResults(payload?.success ? payload.people || [] : []);
        setHighlight(0);
      } catch (error) {
        if (error?.name !== "AbortError") setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, open]);

  // Close when the pointer goes elsewhere.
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

  const pick = (person) => {
    const chosen = { cid: person.cid, name: person.name, email: person.email };
    if (multiple) onChange([...selectedList, chosen]);
    else onChange(chosen);
    setQuery("");
    setResults([]);
    setOpen(multiple);
  };

  const remove = (cid) => {
    if (multiple) onChange(selectedList.filter((person) => String(person.cid) !== String(cid)));
    else onChange(null);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((current) => Math.min(current + 1, Math.max(options.length - 1, 0)));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter") {
      if (open && options[highlight]) {
        event.preventDefault();
        pick(options[highlight]);
      }
    } else if (event.key === "Escape") {
      setOpen(false);
    } else if (event.key === "Backspace" && !query && multiple && selectedList.length > 0) {
      remove(selectedList[selectedList.length - 1].cid);
    }
  };

  const showList = open && term.length > 0;

  return (
    <div ref={rootRef} className="relative">
      {label && (
        <label htmlFor={inputId} className={labelClassName}>
          {label}
        </label>
      )}

      <div className="w-full bg-primary border border-[var(--border-primary)] rounded-lg px-2 py-1.5 flex flex-wrap items-center gap-1.5 focus-within:border-[var(--brand-orange)] transition-all">
        {selectedList.map((person) => (
          <span
            key={person.cid}
            className="inline-flex items-center gap-1 max-w-full rounded-md bg-brand-orange/10 border border-brand-orange/20 px-2 py-0.5 text-[10px] font-bold text-[var(--text-primary)]"
            title={person.email || undefined}
          >
            <UserRound className="w-3 h-3 shrink-0 text-[var(--brand-orange)]" />
            <span className="truncate">{person.name || person.email || person.cid}</span>
            {!disabled && (
              <button
                type="button"
                onClick={() => remove(person.cid)}
                aria-label={t("common.staffPicker.remove", { name: person.name || person.email || "" })}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
        ))}

        {(multiple || selectedList.length === 0) && (
          <div className="flex items-center gap-1.5 flex-1 min-w-[140px]">
            <Search className="w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)]" />
            <input
              id={inputId}
              type="text"
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              autoComplete="off"
              disabled={disabled}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              placeholder={placeholder || t("common.staffPicker.placeholder")}
              className="flex-1 min-w-0 bg-transparent border-0 shadow-none py-1 text-xs font-bold outline-none focus:outline-none focus:ring-0 text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] placeholder:font-medium"
            />
          </div>
        )}
      </div>

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-[600] mt-1 w-full max-h-56 overflow-y-auto rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] shadow-xl py-1"
        >
          {searching && options.length === 0 ? (
            <li className="px-3 py-2 text-[10px] text-[var(--text-secondary)]">{t("common.staffPicker.searching")}</li>
          ) : options.length === 0 ? (
            <li className="px-3 py-2 text-[10px] text-[var(--text-secondary)]">{t("common.staffPicker.noMatch", { term })}</li>
          ) : (
            options.map((person, index) => (
              <li
                key={person.cid}
                role="option"
                aria-selected={index === highlight}
                onMouseEnter={() => setHighlight(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  pick(person);
                }}
                className={`px-3 py-2 cursor-pointer ${index === highlight ? "bg-tertiary" : ""}`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                  <Highlight text={person.name || person.cid} term={term} />
                </div>
                {person.email && (
                  <div className="text-[10px] text-[var(--text-secondary)] truncate">
                    <Highlight text={person.email} term={term} />
                  </div>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
