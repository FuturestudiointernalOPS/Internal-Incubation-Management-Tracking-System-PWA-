"use client";

import { CalendarClock } from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import AppEmptyState from "@/components/ui/AppEmptyState";
import { useI18n } from "@/lib/i18n";

/**
 * Meeting point 3 — the CRM home's prospecting block: follow-ups overdue and
 * due today, and the contact lists in progress, across every project.
 *
 * OWNER: Intern 2 (prospecting side) fills it in Phase 4.
 * PLACED BY: Intern 1, on the CRM home (Phase 4), as <OverviewProspectingSection />.
 * Intern 1 only places it; its contents and data belong to Intern 2.
 *
 * Step 0 placeholder: shows the empty state.
 */
export default function OverviewProspectingSection() {
  const { t } = useI18n();

  return (
    <section>
      <SectionHead
        icon={CalendarClock}
        title={t("crm.prospecting.overview.title")}
        subtitle={t("crm.prospecting.overview.subtitle")}
      />
      <AppEmptyState
        size="sm"
        icon={CalendarClock}
        title={t("crm.prospecting.overview.empty")}
        description={t("crm.prospecting.overview.emptyHint")}
      />
    </section>
  );
}
