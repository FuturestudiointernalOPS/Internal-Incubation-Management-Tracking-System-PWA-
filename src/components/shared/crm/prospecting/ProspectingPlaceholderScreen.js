"use client";

import { ListChecks, CalendarClock } from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import AppEmptyState from "@/components/ui/AppEmptyState";
import { useI18n } from "@/lib/i18n";

const SCREENS = {
  allLists: { icon: ListChecks, key: "crm.prospecting.allLists" },
  followUps: { icon: CalendarClock, key: "crm.prospecting.followUps" },
};

/**
 * Step 0 placeholder for the CRM "All lists" and "Follow-ups" pages, so the
 * new sidebar entries never lead to an error page.
 *
 * OWNER: Intern 2 (prospecting side). Phase 4 replaces each page with its real
 * screen and then deletes this file.
 */
export default function ProspectingPlaceholderScreen({ screen }) {
  const { t } = useI18n();
  const { icon, key } = SCREENS[screen] || SCREENS.allLists;

  return (
    <div className="space-y-6">
      <SectionHead icon={icon} title={t(`${key}.title`)} subtitle={t(`${key}.subtitle`)} />
      <AppEmptyState icon={icon} title={t(`${key}.empty`)} description={t(`${key}.emptyHint`)} />
    </div>
  );
}
