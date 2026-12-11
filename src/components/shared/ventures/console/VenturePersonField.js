"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/lib/i18n";
import { ChevronDown, UserX, X } from "lucide-react";

/**
 * VenturePersonField — ONE control for "who is responsible", across the Venture.
 *
 * An assignment is a platform member OR a name, and this is the only control that
 * expresses both:
 *
 *   a member  — what was typed matches a contact, so we carry their cid
 *   a name    — it matches nobody, and it stays an EXTERNAL assignment
 *
 * It NEVER invents an identity. A name only becomes a member when it matches a
 * contact the platform already has, and this control never creates one. Adding a
 * real person is a deliberate act somewhere else — Name + Email + Phone, invited
 * by email — because a typed name is not a reason to open an account.
 *
 * A name that matches nobody shows an "External" badge. That is a COMPLETE,
 * legitimate state, not an error to be cleared: the Venture can track a
 * consultant, a lawyer or a vendor without them ever having an account.
 *
 * Opening the field drops down the whole staff list, so nobody has to type a
 * colleague's name by hand. Typing filters it, and also searches the other
 * platform members. The list needs `contacts.view`; without it the field stays
 * a plain text input.
 *
 * It is deliberately one component rather than a field per screen. Four screens
 * with four pickers would drift, and a screen that disagrees with the one beside
 * it is worse than no picker at all.
 */
export default function VenturePersonField({
  value = {},
  onChange,
  onPick,
  disabled = false,
  placeholder,
  listId,
}) {
  const { t } = useI18n();
  const generatedId = useId();
  const menuId = listId || `venture-person-${generatedId}`;
  const inputRef = useRef(null);
  const timer = useRef(null);

  const [position, setPosition] = useState(null); // non-null = the list is open
  const [query, setQuery] = useState(""); // what was typed since it opened
  const [staff, setStaff] = useState(null); // null = not read yet
  const [contacts, setContacts] = useState([]);
  const [highlight, setHighlight] = useState(-1);

  useEffect(() => () => clearTimeout(timer.current), []);

  const open = position !== null;

  // The list floats over the page (a table would clip it), so it is closed as
  // soon as the page under it moves.
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event?.target instanceof Element && event.target.id === menuId) return;
      setPosition(null);
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open, menuId]);

  const loadStaff = async () => {
    try {
      const res = await fetch("/api/people/search?scope=staff&all=1");
      const payload = await res.json().catch(() => ({}));
      setStaff(payload.success ? payload.people || [] : []);
    } catch (_) {
      setStaff([]);
    }
  };

  const openList = () => {
    if (disabled) return;
    const box = inputRef.current.getBoundingClientRect();
    const width = Math.max(box.width, 260);
    const below = window.innerHeight - box.bottom;
    const upwards = below < 240 && box.top > below;
    setPosition({
      width,
      left: Math.max(8, Math.min(box.left, window.innerWidth - width - 8)),
      ...(upwards ? { bottom: window.innerHeight - box.top + 4 } : { top: box.bottom + 4 }),
      maxHeight: Math.min(288, Math.max(160, (upwards ? box.top : below) - 12)),
    });
    setHighlight(-1);
    if (staff === null) loadStaff();
  };

  const closeList = () => {
    setPosition(null);
    setQuery("");
  };

  const search = (text) => {
    clearTimeout(timer.current);
    const term = String(text || "").trim();
    if (term.length < 2) {
      setContacts([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/contacts/search?q=${encodeURIComponent(term)}`);
        const payload = await res.json().catch(() => ({}));
        setContacts(payload.success ? payload.contacts || [] : []);
      } catch (_) {
        setContacts([]);
      }
    }, 300);
  };

  const term = query.trim().toLowerCase();
  const matches = (person) =>
    String(person.name || "").toLowerCase().includes(term) ||
    String(person.email || "").toLowerCase().includes(term);
  const staffOptions = (staff || []).filter(matches);
  const staffCids = new Set((staff || []).map((person) => String(person.cid)));
  const otherOptions = term.length < 2 ? [] : contacts.filter((person) => !staffCids.has(String(person.cid)));
  const options = [...staffOptions, ...otherOptions];

  /** Only an EXACT match of a name or email makes someone a platform member.
   *  Anything else stays a name — the machine never chooses between two people
   *  who share one. */
  const matchContact = (text) => {
    const clean = String(text || "").trim().toLowerCase();
    if (!clean) return null;
    const known = new Map([...(staff || []), ...contacts].map((person) => [String(person.cid), person]));
    const found = [...known.values()].filter(
      (person) =>
        String(person.name || "").toLowerCase() === clean ||
        String(person.email || "").toLowerCase() === clean,
    );
    return found.length === 1 ? found[0] : null;
  };

  const handleTyping = (text) => {
    if (!open) openList();
    setQuery(text);
    setHighlight(-1);
    search(text);
    const contact = matchContact(text);
    onChange?.({ name: text || null, cid: contact ? contact.cid : null });
  };

  const pick = (person) => {
    const chosen = { name: person.name || person.email, cid: person.cid };
    closeList();
    (onPick || onChange)?.(chosen);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) openList();
      else setHighlight((current) => Math.min(current + 1, options.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((current) => Math.max(current - 1, 0));
    } else if (event.key === "Enter" && open && options[highlight]) {
      event.preventDefault();
      pick(options[highlight]);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      closeList();
    }
  };

  const name = value.name || "";
  const isMember = Boolean(value.cid);

  const fieldClass =
    "w-full pl-2 pr-6 py-1.5 rounded-lg outline-none border bg-[var(--surface-1)] text-[11px] text-[var(--text-primary)]";

  const renderGroup = (label, people, offset) =>
    people.length > 0 && (
      <>
        <li role="presentation" className="px-3 pt-2 pb-1 text-[9px] font-black uppercase tracking-widest text-[var(--text-secondary)]">
          {label}
        </li>
        {people.map((person, index) => (
          <li
            key={person.cid}
            role="option"
            aria-selected={String(person.cid) === String(value.cid)}
            onMouseEnter={() => setHighlight(offset + index)}
            onClick={() => pick(person)}
            className={`px-3 py-1.5 cursor-pointer ${offset + index === highlight ? "bg-tertiary" : ""}`}
          >
            <div className="text-xs font-bold text-[var(--text-primary)] truncate">{person.name || person.email}</div>
            {person.name && person.email && (
              <div className="text-[10px] text-[var(--text-secondary)] truncate">{person.email}</div>
            )}
          </li>
        ))}
      </>
    );

  return (
    <span className="inline-flex flex-col gap-1 w-full">
      <span className="inline-flex items-center gap-1.5">
        <span className="relative flex-1 min-w-0">
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={open}
            aria-controls={menuId}
            aria-autocomplete="list"
            autoComplete="off"
            value={name}
            disabled={disabled}
            onFocus={openList}
            onClick={() => !open && openList()}
            onBlur={closeList}
            onKeyDown={onKeyDown}
            onChange={(event) => handleTyping(event.target.value)}
            placeholder={placeholder || t("venture.personField.placeholder")}
            className={fieldClass}
          />
          <ChevronDown
            aria-hidden="true"
            className="w-3.5 h-3.5 absolute right-1.5 top-1/2 -translate-y-1/2 pointer-events-none text-[var(--text-secondary)]"
          />
        </span>
        {name && !disabled && (
          <button
            type="button"
            aria-label={t("venture.personField.clear")}
            onClick={() => {
              setContacts([]);
              onChange?.({ name: null, cid: null });
            }}
            className="shrink-0 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </span>

      {name && (
        <span
          className={`self-start text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded flex items-center gap-1 ${
            isMember ? "bg-emerald-500/10 text-emerald-400" : "bg-amber-500/10 text-amber-400"
          }`}
        >
          {!isMember && <UserX className="w-2.5 h-2.5" />}
          {t(isMember ? "venture.personField.member" : "venture.personField.external")}
        </span>
      )}

      {open &&
        createPortal(
          <ul
            id={menuId}
            role="listbox"
            // Keeps the focus in the input, so pressing in the list does not close it.
            onMouseDown={(event) => event.preventDefault()}
            style={position}
            className="fixed z-[1000] overflow-y-auto rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] shadow-xl py-1 text-left"
          >
            {renderGroup(t("venture.personField.staffGroup"), staffOptions, 0)}
            {renderGroup(t("venture.personField.otherGroup"), otherOptions, staffOptions.length)}
            {options.length === 0 && (
              <li role="presentation" className="px-3 py-2 text-[10px] text-[var(--text-secondary)]">
                {t(staff === null ? "venture.personField.loading" : "venture.personField.noMatch")}
              </li>
            )}
          </ul>,
          document.body,
        )}
    </span>
  );
}
