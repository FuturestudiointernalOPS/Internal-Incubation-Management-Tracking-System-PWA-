"use client";

import { User, FileText, Compass, Layers, CreditCard, ListChecks } from "lucide-react";
import SectionHead from "@/components/ui/SectionHead";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import { formatLocaleDate } from "@/lib/constants";
import { PAYMENT_STATUS_STYLES } from "@/components/shared/platform/runs/constants";
import { CameFromCell } from "@/components/shared/crm/people/peopleColumns";
import PersonListsSection from "./PersonListsSection";

/**
 * The person profile's sections — Details, Form answers, Came from, Contexts,
 * Payments and Lists — rendered identically by the person pop-up and the full
 * record's Profile tab. `profile` is the answer of
 * GET /api/crm/people/[cid]/profile; a block that is `null` is one the reader
 * has no right to and is left out.
 */

const CONTEXT_TONE = { participant: "b", facilitator: "o", learner: "g", founder: "w" };
const dayOf = (value, lang) => (value ? formatLocaleDate(value, { year: "numeric", month: "short", day: "numeric" }, lang) : "—");
const monthOf = (value, lang) => (value ? formatLocaleDate(value, { year: "numeric", month: "short" }, lang) : null);

function Empty({ children }) {
  return <p className="text-xs text-[var(--text-secondary)]">{children}</p>;
}

function Row({ label, children }) {
  return (
    <div className="flex flex-col sm:flex-row sm:gap-4 py-1.5 border-b border-[var(--border-primary)] last:border-0">
      <dt className="sm:w-44 shrink-0 text-xs font-semibold text-[var(--text-secondary)]">{label}</dt>
      <dd className="text-sm text-[var(--text-primary)] break-words min-w-0">{children || "—"}</dd>
    </div>
  );
}

function DetailsSection({ profile, t }) {
  const { details } = profile;
  const whatsapp = profile.whatsapp?.number || null;
  return (
    <section className="stf-card">
      <SectionHead icon={User} title={t("crm.people.profile.details")} />
      <dl>
        <Row label={t("crm.people.profile.email")}>{details.email}</Row>
        {details.otherEmails.length > 0 && (
          <Row label={t("crm.people.profile.otherEmails")}>{details.otherEmails.join(", ")}</Row>
        )}
        <Row label={t("crm.people.profile.phone")}>{details.phone}</Row>
        {details.alternativePhone && <Row label={t("crm.people.profile.alternativePhone")}>{details.alternativePhone}</Row>}
        <Row label={t("crm.whatsapp.title")}>{whatsapp}</Row>
        <Row label={t("crm.people.profile.dateOfBirth")}>{details.dateOfBirth}</Row>
        <Row label={t("crm.people.profile.gender")}>{details.gender}</Row>
        <Row label={t("crm.people.profile.country")}>{details.country}</Row>
        <Row label={t("crm.people.profile.address")}>{details.address}</Row>
        <Row label={t("crm.people.profile.language")}>{details.language}</Row>
      </dl>
    </section>
  );
}

function callName(call, t) {
  if (!call || call.id == null) return t("crm.people.profile.noCall");
  return call.deleted ? t("crm.people.profile.callDeleted") : call.name;
}

function FormAnswersSection({ submissions, t, lang }) {
  return (
    <section className="stf-card">
      <SectionHead icon={FileText} title={t("crm.people.profile.formAnswers")} />
      {submissions.length === 0 ? (
        <Empty>{t("crm.people.profile.noFormAnswers")}</Empty>
      ) : (
        <div className="space-y-4">
          {submissions.map((submission) => (
            <div key={submission.submissionId}>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <p className="text-sm font-bold">{callName(submission.call, t)}</p>
                {submission.status && <AppStatusBadge status={submission.status} />}
                <span className="text-xs text-[var(--text-secondary)]">{dayOf(submission.submittedAt, lang)}</span>
              </div>
              {submission.answers.length === 0 ? (
                <Empty>{t("crm.people.profile.noAnswers")}</Empty>
              ) : (
                <dl>
                  {submission.answers.map((answer) => (
                    <Row
                      key={answer.key}
                      label={answer.removed ? `${answer.label} · ${t("crm.people.profile.removedQuestion")}` : answer.label}
                    >
                      <span className="whitespace-pre-line">{answer.value}</span>
                    </Row>
                  ))}
                </dl>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function CameFromAndContexts({ profile, t, lang }) {
  return (
    <section className="stf-card">
      <SectionHead icon={Compass} title={t("crm.people.profile.cameFrom")} />
      {profile.cameFrom ? <CameFromCell origin={profile.cameFrom} t={t} /> : <Empty>{t("crm.people.profile.noOrigin")}</Empty>}
      <div className="mt-4">
        <SectionHead icon={Layers} title={t("crm.people.profile.contexts")} />
        {profile.contexts.length === 0 ? (
          <Empty>{t("crm.people.profile.noContexts")}</Empty>
        ) : (
          <ul className="space-y-1.5">
            {profile.contexts.map((context) => (
              <li key={`${context.kind}:${context.contextType}:${context.contextId}`} className="flex flex-wrap items-center gap-2 text-sm">
                <span className={`stf-tag ${CONTEXT_TONE[context.kind] || ""}`}>{t(`crm.people.contexts.${context.kind}`)}</span>
                <span className="font-semibold">{context.label || "—"}</span>
                <span className="text-xs text-[var(--text-secondary)]">
                  {context.until
                    ? t("crm.people.profile.period", { from: monthOf(context.since, lang) || "?", to: monthOf(context.until, lang) })
                    : t("crm.people.profile.since", { from: monthOf(context.since, lang) || "?" })}
                </span>
                {context.status && <AppStatusBadge status={context.status} />}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function PaymentsSection({ payments, t, lang }) {
  return (
    <section className="stf-card">
      <SectionHead icon={CreditCard} title={t("crm.people.profile.payments")} />
      {payments.length === 0 ? (
        <Empty>{t("crm.people.profile.noPayments")}</Empty>
      ) : (
        <div className="stf-tw">
          <table>
            <thead>
              <tr>
                <th>{t("crm.people.profile.amount")}</th>
                <th>{t("crm.people.profile.status")}</th>
                <th>{t("crm.people.profile.paidOn")}</th>
                <th>{t("crm.people.profile.course")}</th>
                <th>{t("crm.people.profile.call")}</th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => {
                const style = PAYMENT_STATUS_STYLES[payment.status];
                return (
                  <tr key={payment.id}>
                    <td>{payment.amount == null ? "—" : `${payment.amount.toLocaleString(lang)} ${payment.currency || ""}`}</td>
                    <td>
                      <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${style?.cls || ""}`}>
                        {style ? t(style.label) : payment.status}
                      </span>
                    </td>
                    <td>{dayOf(payment.paidAt, lang)}</td>
                    <td>{payment.course?.title || "—"}</td>
                    <td>{callName(payment.call, t)}</td>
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

export default function PersonProfileSections({ profile, t, lang }) {
  return (
    <div className="space-y-4">
      <DetailsSection profile={profile} t={t} />
      {profile.formAnswers && <FormAnswersSection submissions={profile.formAnswers} t={t} lang={lang} />}
      <CameFromAndContexts profile={profile} t={t} lang={lang} />
      {profile.payments && <PaymentsSection payments={profile.payments} t={t} lang={lang} />}
      <section className="stf-card">
        <SectionHead icon={ListChecks} title={t("crm.people.profile.lists")} />
        <PersonListsSection cid={profile.cid} />
      </section>
    </div>
  );
}
