"use client";

import Link from "next/link";
import { Clock, ExternalLink, StickyNote } from "lucide-react";
import AppModal from "@/components/ui/AppModal";
import AppEmptyState from "@/components/ui/AppEmptyState";
import SectionHead from "@/components/ui/SectionHead";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/hooks/useApi";
import { formatLocaleDate } from "@/lib/constants";
import WhatsAppAction from "@/components/shared/crm/WhatsAppAction";
import { useCrmCapabilities } from "@/components/shared/crm/useCrmCapabilities";
import PersonProfileSections from "./PersonProfileSections";
import TimelineEventList from "./TimelineEventList";
import { usePersonProfile } from "./usePersonProfile";
import { TIMELINE_LIMIT, pickTimeline, addTimelineNote } from "./constants";

/**
 * THE PERSON POP-UP — one click on a name in the People list tells the whole
 * story: header (identity, joined, Add note, WhatsApp, Open full record), the
 * shared profile sections, then the Journey (the person's timeline). The full
 * record's Profile tab renders the same `PersonProfileSections`.
 */
export default function PersonProfileModal({ cid, onClose, basePath = "/staff/crm" }) {
  const { t, lang } = useI18n();
  const { prompt, alert } = useDialogs();
  const { holds } = useCrmCapabilities();
  const { profile, loading, error } = usePersonProfile(cid, lang);
  const { data: events, refresh: refreshEvents } = useApi(
    cid ? `/api/contacts/${encodeURIComponent(cid)}/timeline?limit=${TIMELINE_LIMIT}` : null,
    { defaultValue: [], transform: pickTimeline, deps: [cid] },
  );

  async function handleAddNote() {
    const text = await prompt({ message: t("crm.people.profile.addNote"), inputLabel: t("crm.people.profile.note"), required: true });
    if (!text) return;
    if (await addTimelineNote(cid, text)) refreshEvents();
    else await alert({ message: t("errors.somethingWrong") });
  }

  const title = profile?.name || (loading ? t("crm.people.loading") : t("crm.people.contactNotFound"));

  return (
    <AppModal isOpen={Boolean(cid)} onClose={onClose} title={title} size="xl">
      {loading && !profile ? (
        <p className="text-sm text-[var(--text-secondary)]">{t("crm.people.loading")}</p>
      ) : !profile ? (
        <p className="text-sm text-[var(--text-secondary)]">{t(error ? "crm.people.contactNotFound" : "crm.people.loading")}</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="stf-tag o">{t(`crm.people.profile.identity.${profile.identity}`)}</span>
              <span className="text-[var(--text-secondary)]">
                {t("crm.people.profile.joined", {
                  date: profile.joinedAt ? formatLocaleDate(profile.joinedAt, { year: "numeric", month: "short", day: "numeric" }, lang) : "—",
                })}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {holds("contacts", "edit") && (
                <button type="button" className="stf-btn" onClick={handleAddNote}>
                  <StickyNote size={14} /> {t("crm.people.profile.addNote")}
                </button>
              )}
              <WhatsAppAction contact={{ name: profile.name, whatsapp: profile.whatsapp }} />
              <Link href={`${basePath}/people/${encodeURIComponent(cid)}`} className="stf-btn">
                <ExternalLink size={14} /> {t("crm.people.profile.openRecord")}
              </Link>
            </div>
          </div>

          <PersonProfileSections profile={profile} t={t} lang={lang} />

          <section className="stf-card">
            <SectionHead icon={Clock} title={t("crm.people.profile.journey")} />
            {events.length === 0 ? (
              <AppEmptyState size="sm" icon={Clock} title={t("crm.people.noEvents")} />
            ) : (
              <TimelineEventList events={events} t={t} lang={lang} />
            )}
          </section>
        </div>
      )}
    </AppModal>
  );
}
