"use client";

/**
 * CRM — Person timeline (shared screen).
 *
 * Rendered by the CRM workspace route (/crm/timeline); the legacy admin route
 * redirects here (and carries `?cid=` across). `basePath` drives the back links
 * and the contact-search navigation and defaults to the workspace. Read-only by
 * nature (every write is a contacts.edit API call made elsewhere), so no
 * readOnly flag.
 */

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Clock, User, Search, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useSafeBack } from "@/lib/useSafeBack";
import { cacheGet, cacheSet } from "@/lib/hooks/useApi";
import TimelineEventList from "@/components/shared/crm/people-detail/TimelineEventList";
import { ROLE_LABELS } from "@/components/shared/crm/people-detail/constants";

function TimelinePageContent({ basePath }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const contactId = searchParams.get("cid");
  const { t, lang } = useI18n();
  const goBack = useSafeBack(basePath);

  const [contact, setContact] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [moduleFilter, setModuleFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!contactId) return;
    async function fetchTimeline(bypassCache = false) {
      const url = `/api/contacts/${contactId}/timeline?limit=100${moduleFilter ? `&module=${moduleFilter}` : ""}`;
      const apply = (data) => {
        if (data.success) {
          setContact(data.contact);
          setEvents(data.events || []);
        }
      };
      setLoading(true);
      try {
        // Cache-first paint: returning to this contact / switching filters
        // renders instantly from a fresh snapshot.
        if (!bypassCache) {
          const cached = cacheGet(url);
          if (cached !== null && cached.success) {
            apply(cached);
            setLoading(false);
          }
        }
        const res = await fetch(url);
        const data = await res.json();
        if (data.success) {
          cacheSet(url, data);
          apply(data);
        }
      } catch (error) {
        console.error("Timeline fetch error:", error);
      } finally {
        setLoading(false);
      }
    }
    fetchTimeline();
  }, [contactId, moduleFilter]);

  async function handleContactSearch(query) {
    setSearchQuery(query);
    if (query.length < 2) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const res = await fetch(`/api/contacts/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      setSearchResults(data.contacts || []);
    } catch {}
    setSearching(false);
  }


  if (!contactId) {
    return (
      <>
        <div className="p-8 max-w-4xl mx-auto">
          <div className="bg-primary border border-[var(--border-primary)] rounded-2xl p-10 text-center">
            <Clock className="w-12 h-12 mx-auto mb-4 text-[var(--text-secondary)]" />
            <h2 className="text-lg font-black uppercase mb-2">{t("crm.timeline.selectContact")}</h2>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              {t("crm.timeline.selectContactHint")}
            </p>
            <div className="max-w-md mx-auto mb-4">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  placeholder={t("crm.timeline.searchPlaceholder")}
                  value={searchQuery}
                  onChange={(event) => handleContactSearch(event.target.value)}
                  className="w-full bg-tertiary border border-[var(--border-primary)] rounded-xl py-3 pl-12 pr-4 text-sm outline-none focus:border-[var(--brand-orange)]"
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-2 bg-tertiary border border-[var(--border-primary)] rounded-xl overflow-hidden text-left">
                  {searchResults.map((contact) => (
                    <button
                      key={contact.cid}
                      onClick={() => router.push(`${basePath}/timeline?cid=${contact.cid}`)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary transition-colors text-left"
                    >
                      <User className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
                      <div>
                        <p className="text-sm font-bold">{contact.name}</p>
                        <p className="text-[10px] text-[var(--text-secondary)]">{contact.email}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {searching && <p className="text-[10px] text-[var(--text-secondary)] mt-2">{t("crm.timeline.searching")}</p>}
            </div>
            <Link
              href={basePath}
              className="inline-flex items-center gap-2 px-5 py-3 bg-[var(--brand-orange)] text-black font-bold text-sm uppercase rounded-xl"
            >
              {t("crm.timeline.backToCrm")}
            </Link>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <button onClick={goBack} className="inline-flex items-center gap-2 text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest hover:text-[var(--brand-orange)] transition-colors">
              <ArrowLeft className="w-3.5 h-3.5" />
              {t("crm.backToPrevious")}
            </button>
            <Link href={basePath} className="block text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest hover:text-[var(--brand-orange)] mt-2">
              ← {t("crm.timeline.breadcrumbCrm")}
            </Link>
            <h1 className="text-xl font-black uppercase tracking-tight mt-1">
              {contact ? contact.name : t("crm.timeline.timelineTitle")}
            </h1>
            {contact && (
              <p className="text-xs text-[var(--text-secondary)]">
                {contact.email} · {t(ROLE_LABELS[contact.role] || "") || contact.role || t("crm.timeline.unassigned")}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { key: "", label: t("crm.timeline.filterAll") },
            { key: "crm", label: t("crm.modules.crm") },
            { key: "forms", label: t("crm.timeline.filterForms") },
            { key: "programs", label: t("crm.timeline.filterPrograms") },
            { key: "ventures", label: t("crm.timeline.filterVentures") },
            { key: "investors", label: t("crm.timeline.filterInvestors") },
            { key: "communications", label: t("crm.timeline.filterComms") },
            { key: "system", label: t("crm.timeline.filterSystem") },
          ].map((filterOption) => (
            <button
              key={filterOption.key}
              onClick={() => setModuleFilter(filterOption.key)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-colors ${
                moduleFilter === filterOption.key
                  ? "bg-[var(--brand-orange)] text-black border-orange-600"
                  : "bg-primary border-[var(--border-primary)] text-[var(--text-secondary)] hover:border-[var(--brand-orange)]"
              }`}
            >
              {filterOption.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="text-center py-10">
            <p className="text-sm text-[var(--text-secondary)]">{t("crm.timeline.loadingTimeline")}</p>
          </div>
        ) : events.length === 0 ? (
          <div className="bg-primary border border-[var(--border-primary)] rounded-2xl p-10 text-center">
            <Clock className="w-10 h-10 mx-auto mb-3 text-[var(--text-secondary)]" />
            <p className="text-sm font-bold mb-1">{t("crm.timeline.noEventsYet")}</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("crm.timeline.emptyStateHint", { name: contact?.name || t("crm.timeline.thisPerson") })}
            </p>
          </div>
        ) : (
          <TimelineEventList events={events} t={t} lang={lang} />
        )}

        <p className="text-[10px] text-[var(--text-secondary)] text-center">
          {t("crm.timeline.phaseNote")}
        </p>
      </div>
    </>
  );
}

export default function TimelineScreen({ basePath = "/staff/crm" }) {
  const { t } = useI18n();
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">{t("crm.timeline.loading")}</div>}>
      <TimelinePageContent basePath={basePath} />
    </Suspense>
  );
}
