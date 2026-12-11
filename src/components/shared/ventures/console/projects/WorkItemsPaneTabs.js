"use client";

import Link from "next/link";
import { ListChecks, Mail, Users } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * PEOPLE · WORK ITEMS — one heading each, in the section-heading style, on a
 * full-width line. The active one is lit and the view shows its content below.
 * "Sent emails" sits at the right of the same line.
 */
export default function WorkItemsPaneTabs({ hasPeople, showPeople, onSelect, workSubtitle, emailsHref }) {
  const { t } = useI18n();
  return (
      <div
        className="stf-sech"
        style={{ marginTop: 28, paddingBottom: 0, borderBottom: "1px solid var(--border-primary)" }}
      >
        <div role="tablist" style={{ gap: 24, alignItems: "flex-end" }}>
          {[
            ...(hasPeople ? [{ id: "people", icon: Users, title: t("venture.people.title") }] : []),
            {
              id: "work",
              icon: ListChecks,
              title: t("venture.projects.workItems"),
              subtitle: workSubtitle,
            },
          ].map((tab) => {
            const active = tab.id === "people" ? showPeople : !showPeople;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelect(tab.id)}
                style={{
                  textAlign: "left",
                  opacity: active ? 1 : 0.5,
                  paddingBottom: 8,
                  marginBottom: -1,
                  borderBottom: `2px solid ${active ? "var(--brand-orange)" : "transparent"}`,
                }}
              >
                <h4>
                  <TabIcon size={15} />
                  {tab.title}
                </h4>
                {tab.subtitle && active && <div className="stf-k">{tab.subtitle}</div>}
              </button>
            );
          })}
        </div>
        {emailsHref && (
          <Link href={emailsHref} className="stf-btn sm" style={{ marginBottom: 8 }}>
            <Mail size={13} /> {t("venture.sentEmails.open")}
          </Link>
        )}
      </div>
  );
}
