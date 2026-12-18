"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Settings2, ArrowLeft } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import { TableSkeleton } from "@/components/ui/Skeleton";
import ContactsScreen from "@/components/shared/contacts/ContactsScreen";
import PeopleDirectory from "@/components/shared/crm/people/PeopleDirectory";
import { useCrmCapabilities } from "@/components/shared/crm/useCrmCapabilities";
import { useI18n } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/**
 * CRM WORKSPACE — People: the central list of everyone ImpactOS knows.
 *
 * Everyone with `contacts.view` gets the People list (one row per person, where
 * they came from, their contexts and lists, filters and saved views). Whoever
 * may create or edit contacts can also switch to the contact management screen
 * (groups, invitations, bulk assignment) — the same capabilities the mutations
 * enforce, never an identity. The APIs remain the authority.
 */
export default function CrmContactsPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { holds, loaded } = useCrmCapabilities();
  const [managing, setManaging] = useState(false);

  // Wait for the permission read instead of flashing the wrong screen.
  if (!loaded) return <TableSkeleton rows={10} />;

  const canManage = holds("contacts", "create") || holds("contacts", "edit");

  if (managing && canManage) {
    return (
      <div className="space-y-4">
        <AppButton variant="secondary" icon={ArrowLeft} onClick={() => setManaging(false)}>
          {t("crm.people.backToList")}
        </AppButton>
        <ContactsScreen />
      </div>
    );
  }

  return (
    <PeopleDirectory
      onOpen={(cid) => router.push(`/staff/crm/people/${encodeURIComponent(cid)}`)}
      toolbar={canManage ? (
        <AppButton variant="secondary" icon={Settings2} onClick={() => setManaging(true)}>
          {t("crm.people.manage")}
        </AppButton>
      ) : null}
    />
  );
}
