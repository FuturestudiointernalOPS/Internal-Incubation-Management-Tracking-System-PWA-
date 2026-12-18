"use client";

import React, { useEffect, useState } from "react";
import { Briefcase } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import CrmActionDashboard from "@/components/shared/crm/CrmActionDashboard";
import CrmHome from "@/components/shared/crm/overview/CrmHome";
import PageHero from "@/components/ui/PageHero";
import SectionHead from "@/components/ui/SectionHead";

export const dynamic = "force-dynamic";

/**
 * CRM WORKSPACE — the single entry point for the CRM section.
 *
 * The home answers "what needs doing today?" without searching: the people side
 * (figures, Today, new people, payments, activity — `CrmHome`), then the
 * leads-and-opportunities action dashboard for whoever holds `crm.view`. The
 * doors to organisations, lists, follow-ups and settings live in the sidebar.
 *
 * Nothing here is a permission — the APIs authorize every request again — the
 * capability read only keeps the dashboard away from a profile that cannot
 * open it.
 */
export default function CrmWorkspace() {
  const { t } = useI18n();
  const [effective, setEffective] = useState(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/me/permissions")
      .then((response) => response.json())
      .then((permissionData) => {
        if (!alive || !permissionData.success) return;
        setEffective(permissionData.effective || null);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const has = (moduleKey, capability) =>
    Number(effective?.[moduleKey]?.[capability] ?? 0) >= 1;

  const canSeeCrm = has("crm", "view");

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-20">
      <PageHero kicker={t("crm.hub.kicker")} title={t("crm.hub.title")} subtitle={t("crm.hub.subtitle")} />

      <CrmHome canSearch={canSeeCrm} />

      {canSeeCrm && (
        <section className="space-y-4">
          <SectionHead icon={Briefcase} title={t("crm.home.deals")} subtitle={t("crm.home.dealsHint")} />
          <CrmActionDashboard />
        </section>
      )}
    </div>
  );
}
