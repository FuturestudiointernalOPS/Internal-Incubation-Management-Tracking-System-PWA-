"use client";

import { useState } from "react";
import { Users, UserPlus, CreditCard, CalendarCheck, Activity } from "lucide-react";
import KpiCard from "@/components/ui/KpiCard";
import SectionHead from "@/components/ui/SectionHead";
import AppEmptyState from "@/components/ui/AppEmptyState";
import { useI18n } from "@/lib/i18n";
import { useApi } from "@/lib/hooks/useApi";
import { formatLocaleDate } from "@/lib/constants";
import { timelineEventLabel } from "@/lib/crm/timelineLabels";
import { PAYMENT_STATUS_STYLES } from "@/components/shared/platform/runs/constants";
import OverviewProspectingSection from "@/components/shared/crm/overview/OverviewProspectingSection";
import PersonProfileModal from "@/components/shared/crm/people-detail/PersonProfileModal";
import CrmGlobalSearch from "@/components/shared/crm/CrmGlobalSearch";

/**
 * The CRM home's people side: figures, Today (the prospecting meeting point),
 * new people this week grouped by where they came from, recent payments and
 * recent activity, under the CRM search (`canSearch`: the search needs
 * `crm.view`). Reads GET /api/crm/overview; a block the reader has no right to
 * comes back `null` and is not shown. A person's name opens their pop-up.
 */

const pickOverview = (payload) => (payload?.success ? payload : null);
const dayOf = (value, lang) => (value ? formatLocaleDate(value, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }, lang) : "—");

function PersonLink({ cid, name, onOpen }) {
  if (!cid) return <span>{name || "—"}</span>;
  return (
    <button type="button" className="text-left font-semibold text-[var(--brand-orange)] hover:underline" onClick={() => onOpen(cid)}>
      {name || cid}
    </button>
  );
}

function NewPeople({ groups, days, t, onOpen }) {
  return (
    <section className="stf-card">
      <SectionHead icon={UserPlus} title={t("crm.home.newPeople")} subtitle={t("crm.home.newPeopleHint", { days })} />
      {groups.length === 0 ? (
        <AppEmptyState size="sm" icon={UserPlus} title={t("crm.home.noNewPeople")} />
      ) : (
        <div className="stf-grid c3">
          {groups.map((group) => (
            <div key={group.kind}>
              <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {t(group.kind === "unknown" ? "crm.home.originUnknown" : `crm.people.origins.${group.kind}`)} · {group.count}
              </p>
              <ul className="mt-1 space-y-1 text-sm">
                {group.people.map((person) => (
                  <li key={person.cid} className="min-w-0 truncate">
                    <PersonLink cid={person.cid} name={person.name} onOpen={onOpen} />
                    {person.cameFrom?.label && <span className="text-xs text-[var(--text-secondary)]"> · {person.cameFrom.label}</span>}
                  </li>
                ))}
                {group.count > group.people.length && (
                  <li className="text-xs text-[var(--text-secondary)]">{t("crm.home.andMore", { count: group.count - group.people.length })}</li>
                )}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function RecentPayments({ payments, t, lang, onOpen }) {
  return (
    <section className="stf-card">
      <SectionHead icon={CreditCard} title={t("crm.home.recentPayments")} />
      {payments.length === 0 ? (
        <AppEmptyState size="sm" icon={CreditCard} title={t("crm.people.profile.noPayments")} />
      ) : (
        <div className="stf-tw">
          <table>
            <thead>
              <tr>
                <th>{t("crm.home.person")}</th>
                <th>{t("crm.people.profile.amount")}</th>
                <th>{t("crm.people.profile.status")}</th>
                <th>{t("crm.people.profile.course")}</th>
                <th>{t("crm.home.date")}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => {
                const style = PAYMENT_STATUS_STYLES[payment.status];
                return (
                  <tr key={payment.id}>
                    <td><PersonLink cid={payment.person.cid} name={payment.person.name || payment.person.email} onOpen={onOpen} /></td>
                    <td>{payment.amount == null ? "—" : `${payment.amount.toLocaleString(lang)} ${payment.currency || ""}`}</td>
                    <td>
                      <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${style?.cls || ""}`}>
                        {style ? t(style.label) : payment.status}
                      </span>
                    </td>
                    <td>{payment.course?.title || "—"}</td>
                    <td>{dayOf(payment.paidAt || payment.createdAt, lang)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function RecentActivity({ events, t, lang, onOpen }) {
  return (
    <section className="stf-card">
      <SectionHead icon={Activity} title={t("crm.home.recentActivity")} />
      {events.length === 0 ? (
        <AppEmptyState size="sm" icon={Activity} title={t("crm.people.noEvents")} />
      ) : (
        <ul className="space-y-2">
          {events.map((event) => (
            <li key={event.id} className="flex flex-wrap items-baseline gap-x-2 text-sm">
              <PersonLink cid={event.contact_cid} name={event.contact_name} onOpen={onOpen} />
              <span>{timelineEventLabel(event, t)}</span>
              <span className="text-xs text-[var(--text-secondary)]">{dayOf(event.created_at, lang)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function CrmHome({ canSearch = false }) {
  const { t, lang } = useI18n();
  const [openCid, setOpenCid] = useState(null);
  const { data, loading } = useApi("/api/crm/overview", { defaultValue: null, transform: pickOverview });
  const figures = data?.figures || {};

  return (
    <div className="space-y-6">
      {canSearch && <CrmGlobalSearch onOpenPerson={setOpenCid} />}

      <div className="stf-grid c3">
        {figures.people !== null && (
          <KpiCard icon={Users} label={t("crm.home.people")} value={figures.people ?? 0} loading={loading && !data} />
        )}
        {figures.newThisWeek !== null && (
          <KpiCard icon={UserPlus} label={t("crm.home.newThisWeek")} value={figures.newThisWeek ?? 0} loading={loading && !data} />
        )}
        {figures.paymentsThisMonth !== null && (
          <KpiCard
            icon={CreditCard}
            label={t("crm.home.paymentsThisMonth")}
            value={figures.paymentsThisMonth ?? 0}
            loading={loading && !data}
            hint={(figures.paidThisMonth || []).map((row) => `${row.total.toLocaleString(lang)} ${row.currency || ""}`).join(" · ") || undefined}
          />
        )}
      </div>

      <section className="stf-card">
        <SectionHead icon={CalendarCheck} title={t("crm.home.today")} />
        <OverviewProspectingSection />
      </section>

      {data?.newPeople && <NewPeople groups={data.newPeople} days={data.windows?.newPeopleDays ?? 7} t={t} onOpen={setOpenCid} />}
      {data?.recentPayments && <RecentPayments payments={data.recentPayments} t={t} lang={lang} onOpen={setOpenCid} />}
      {data && <RecentActivity events={data.recentActivity || []} t={t} lang={lang} onOpen={setOpenCid} />}
      {!loading && !data && <p className="text-sm text-[var(--text-secondary)]">{t("crm.dashboard.loadFailed")}</p>}

      {openCid && <PersonProfileModal cid={openCid} onClose={() => setOpenCid(null)} />}
    </div>
  );
}
