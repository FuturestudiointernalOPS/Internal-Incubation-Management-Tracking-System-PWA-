"use client";

import { AlertTriangle } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import StatusCard from "@/components/ui/StatusCard";

/**
 * The share of the last four weeks' submitted stand-ups that flagged a blocker,
 * as a single insight card (`accountabilityModel`).
 */
export function BlockerRateCard({ accountability, onOpen }) {
  const { t } = useI18n();
  return <StatusCard tone="r" icon={AlertTriangle} label={t("admin.blockerRate")} value={`${accountability.blockerRate}%`} hint={t("admin.accountability.ofStandups")} onClick={onOpen} />;
}
