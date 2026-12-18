"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Calendar, FolderKanban, Rocket, UserPlus, Users } from "lucide-react";
import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import AddLeadManagerModal from "./AddLeadManagerModal";
import NavGroupMenu from "./VentureHubNav/NavGroupMenu";
import { NAV_GROUPS, keysOf } from "./VentureHubNav/navGroups";

const pickVenture = (payload) => (payload?.success ? payload.venture || null : null);

const STAGE = {
  idea: ["vadmin.detail.stageIdea", "text-blue-400 bg-blue-500/10"],
  validation: ["vadmin.detail.stageValidation", "text-purple-400 bg-purple-500/10"],
  early_traction: ["vadmin.detail.stageEarlyTraction", "text-amber-400 bg-amber-500/10"],
  growth: ["vadmin.detail.stageGrowth", "text-emerald-400 bg-emerald-500/10"],
  scaling: ["vadmin.detail.stageScaling", "text-[var(--brand-orange)] bg-brand-orange/10"],
};

/**
 * THE VENTURE'S NAVIGATION BAR — one bar, on every view of a Venture.
 *
 * Every view is a tab of ONE address: `/admin/ventures/[id]?tab=…`. The bar
 * carries the Venture's name and the way to anywhere in it, plus the Project
 * button and the Staff menu. It sits in the Venture's layout, so no page
 * repeats it and no view needs a "back to…" link: the bar IS the way around.
 *
 * The 23 views are reached through SEVEN grouped entries (see `navGroups.js`)
 * rather than 23 tabs over two sideways-scrolling rows. The old bar hid its own
 * ends — nothing said there were more tabs past the right edge — and gave
 * Dashboard and Edit the same weight. Every `?tab=` key still resolves; only
 * the way to them changed.
 *
 * The retired per-view addresses (/journey, /reports, /verification, …) are
 * generated as redirects from the address catalogue and land on these tabs.
 */
export default function VentureHubNav({ id }) {
  const { t, lang } = useI18n();
  const router = useRouter();
  const pathname = usePathname() || "";
  const searchParams = useSearchParams();
  const base = `/admin/ventures/${id}`;
  const { data: venture } = useApi(id ? `/api/ventures/${id}` : null, {
    defaultValue: null,
    transform: pickVenture,
    deps: [id],
  });

  const [showLeadManager, setShowLeadManager] = useState(false);
  const [staffMenu, setStaffMenu] = useState(false);
  const staffMenuRef = useRef(null);
  useEffect(() => {
    if (!staffMenu) return undefined;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !staffMenuRef.current?.contains(event.target)) {
        setStaffMenu(false);
      }
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [staffMenu]);

  const tab = searchParams?.get("tab") || "";
  const atHub = pathname === base || pathname === `${base}/`;
  // A tab only counts as active on the hub itself: a child address (the Project
  // page) must not light a group up.
  const activeTab = atHub ? tab : null;
  const onProject = atHub && tab === "projects";
  const [stageLabel, stageColor] = STAGE[venture?.business_stage] || STAGE.idea;

  return (
    <>
      {/* The way back to the list of Ventures: shown once, on every view of a Venture. */}
      <Link
        href="/admin/ventures"
        className="flex items-center gap-2 mb-5 text-[10px] font-bold text-slate-500 uppercase tracking-widest hover:text-[var(--text-primary)] transition-all"
      >
        <ArrowLeft className="w-3 h-3" /> {t("vadmin.detail.backToVentures")}
      </Link>

      <div className="card mb-8">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="flex items-center gap-5">
            {venture?.logo_url ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={venture.logo_url}
                alt={venture.company_name || venture.name || ""}
                className="w-16 h-16 rounded-2xl object-contain bg-[var(--surface-1)] border border-[var(--border-primary)] p-1.5 shrink-0 shadow-sm"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-brand-orange/10 flex items-center justify-center shrink-0">
                <Rocket className="w-8 h-8 text-[var(--brand-orange)]" />
              </div>
            )}
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h1 className="text-2xl font-black text-[var(--text-primary)]">{venture?.company_name || venture?.name || "…"}</h1>
                {venture && (
                  <span className={`text-[8px] font-black uppercase px-2 py-1 rounded ${stageColor}`}>{t(stageLabel)}</span>
                )}
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-500">
                <span className="font-mono">{venture?.venture_id || id}</span>
                {venture?.created_at && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {t("vadmin.detail.registered", { date: new Date(venture.created_at).toLocaleDateString(lang) })}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-3">
            {/* The Project board. It used to sit at the end of the tab row, where
                it covered the last tab; beside Staff it covers nothing. */}
            <Link
              href={`${base}?tab=projects`}
              aria-current={onProject ? "page" : undefined}
              className={`px-4 py-2 rounded-xl border text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 whitespace-nowrap ${
                onProject ? "border-[var(--brand-orange)] text-[var(--brand-orange)]" : "border-[var(--border-primary)] hover:bg-tertiary"
              }`}
            >
              <FolderKanban className="w-3 h-3" /> {t("vadmin.detail.journey")}
            </Link>

            {/* Staff: who manages/coaches this Venture — and inviting a founder. */}
            <div className="relative" ref={staffMenuRef}>
              <button
                onClick={() => setStaffMenu((open) => !open)}
                aria-haspopup="menu"
                aria-expanded={staffMenu}
                className="px-4 py-2 rounded-xl border border-[var(--border-primary)] text-[9px] font-black uppercase tracking-widest hover:bg-tertiary transition-all flex items-center gap-2"
                title={t("vadmin.detail.staffTitle")}
              >
                <Users className="w-3 h-3" /> {t("vadmin.detail.staff")}
              </button>
              {staffMenu && (
                <div role="menu" className="absolute right-0 z-[60] mt-1 min-w-[220px] rounded-xl border border-[var(--border-primary)] bg-[var(--surface-1)] shadow-2xl py-1">
                  <button
                    role="menuitem"
                    onClick={() => { setStaffMenu(false); setShowLeadManager(true); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-[11px] font-bold hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" /> {t("vadmin.detail.addLeadManager")}
                  </button>
                  <button
                    role="menuitem"
                    onClick={() => { setStaffMenu(false); router.push(`${base}?tab=founders`); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-[11px] font-bold hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> {t("vadmin.dashboard.inviteFounder")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ONE row. Seven entries, six of them groups; the Project button sits
            with the Staff button above, where it no longer overlaps a tab. */}
        <nav className="mt-8 border-b border-[var(--border-primary)]" aria-label={t("vadmin.detail.navigation")}>
          <div className="flex flex-wrap items-center gap-x-1">
            {NAV_GROUPS.map((group) => {
              if (!group.items) {
                const Icon = group.icon;
                const active = keysOf(group).includes(activeTab);
                return (
                  <Link
                    key={group.key}
                    href={base}
                    aria-current={active ? "page" : undefined}
                    className={`px-5 py-3 text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all border-b-2 whitespace-nowrap ${
                      active
                        ? "border-[var(--brand-orange)] text-[var(--brand-orange)]"
                        : "border-transparent text-slate-500 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {t(group.label)}
                  </Link>
                );
              }
              return (
                <NavGroupMenu key={group.key} group={group} base={base} activeTab={activeTab} />
              );
            })}
          </div>
        </nav>
      </div>

      {showLeadManager && <AddLeadManagerModal onClose={() => setShowLeadManager(false)} ventureId={id} />}
    </>
  );
}
