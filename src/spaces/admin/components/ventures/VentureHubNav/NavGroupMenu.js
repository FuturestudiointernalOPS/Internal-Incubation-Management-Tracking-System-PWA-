"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { keysOf } from "./navGroups";

/**
 * ONE GROUP of the Venture's bar: a button that opens its destinations.
 *
 * The button carries the group's own look when the view you are on belongs to
 * it, so the bar still answers "where am I?" without showing 23 tabs. It closes
 * on Escape and on a click outside, like every other menu in this hub.
 *
 * It is a DISCLOSURE, not an ARIA `menu`: these are links to pages, and a
 * `role="menuitem"` would hide that from assistive technology (and from anything
 * that asks the page for its links). Button + `aria-expanded` + a list of real
 * links is the pattern for navigation.
 */
export default function NavGroupMenu({ group, base, activeTab }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !ref.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const Icon = group.icon;
  const active = group.items.some((item) => keysOf(item).includes(activeTab));
  const current = group.items.find((item) => keysOf(item).includes(activeTab));

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={`venture-nav-${group.key}`}
        aria-current={active ? "page" : undefined}
        className={`px-5 py-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 whitespace-nowrap ${
          active
            ? "border-[var(--brand-orange)] text-[var(--brand-orange)]"
            : "border-transparent text-slate-500 hover:text-[var(--text-primary)]"
        }`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        {t(group.label)}
        {/* The view you are on, named on the button: a group that is active says
            WHICH of its views you are in, so the menu need not be opened to know. */}
        {current ? <span className="hidden xl:inline opacity-70">· {t(current.label)}</span> : null}
        <ChevronDown className={`w-3 h-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div
          id={`venture-nav-${group.key}`}
          className="absolute left-0 z-[60] mt-1 min-w-[220px] rounded-xl border border-[var(--border-primary)] bg-[var(--surface-1)] shadow-2xl py-1"
        >
          {group.items.map((item) => {
            const ItemIcon = item.icon;
            const isCurrent = keysOf(item).includes(activeTab);
            return (
              <Link
                key={item.key}
                href={`${base}?tab=${item.key}`}
                onClick={() => setOpen(false)}
                aria-current={isCurrent ? "page" : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-left text-[11px] font-bold transition-colors ${
                  isCurrent
                    ? "text-[var(--brand-orange)] bg-brand-orange/5"
                    : "text-[var(--text-primary)] hover:bg-[var(--surface-2)]"
                }`}
              >
                <ItemIcon className="w-3.5 h-3.5 shrink-0" />
                {t(item.label)}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
