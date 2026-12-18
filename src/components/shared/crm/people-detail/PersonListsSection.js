"use client";

import { ListChecks } from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import AppEmptyState from "@/components/ui/AppEmptyState";
import { useI18n } from "@/lib/i18n";

/**
 * Meeting point 1 — the person pop-up's "Lists" section: every project contact
 * list this person is on, with their steps, responses and meeting notes.
 *
 * OWNER: Intern 2 (prospecting side) fills it in Phase 3.
 * PLACED BY: Intern 1, in the person pop-up and full record (Phase 3), as
 *   <PersonListsSection cid={cid} />
 * Intern 1 only places it; its contents and data belong to Intern 2.
 *
 * Step 0 placeholder: shows the empty state for everyone.
 */
// eslint-disable-next-line no-unused-vars
export default function PersonListsSection({ cid }) {
  const { t } = useI18n();

  return (
    <section>
      <SectionHead icon={ListChecks} title={t("crm.prospecting.listsSection.title")} />
      <AppEmptyState
        size="sm"
        icon={ListChecks}
        title={t("crm.prospecting.listsSection.empty")}
        description={t("crm.prospecting.listsSection.emptyHint")}
      />
    </section>
  );
}
