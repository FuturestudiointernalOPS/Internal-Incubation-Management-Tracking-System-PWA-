"use client";

import { useState } from "react";
import {
  Shield, Loader2, ArrowLeft, Building2, Globe, Link,
  Target, FileText, CheckCircle2, XCircle, MessageSquare,
  Clock,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { useSafeBack } from "@/lib/useSafeBack";
import AppCard from "@/components/ui/AppCard";
import AppButton from "@/components/ui/AppButton";
import { useApi } from "@/lib/hooks/useApi";

// Module scope on purpose: the hook keys its internal callback on this function,
// so an inline arrow would give it a new identity on every render and refetch in
// a loop.
const pickPendingInvestors = (payload) => (payload?.success ? payload.investors || [] : []);

export default function InvestorReviewPage() {
  const goBack = useSafeBack("/admin/investors");
  const { t } = useI18n();
  const [selected, setSelected] = useState(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [saving, setSaving] = useState(false);
  // The loader's work — painting from the cache first, discarding a stale
  // response, the background refresh — belongs to the hook, so the screen keeps
  // no data state of its own and never sets state from an effect. The review
  // action calls refresh(), which bypasses the cache like bypassCache did.
  const { data: investors, loading, refresh } = useApi(
    "/api/investor/approval?status=pending_review",
    { defaultValue: [], transform: pickPendingInvestors },
  );

  const fetchDetail = async (investor) => {
    setSelected(investor);
    setReviewNotes(investor.review_notes || "");
  };

  const notify = (type, message) => window.dispatchEvent(new CustomEvent("impactos:notify", { detail: { type, message } }));

  // recommend = internal opinion only (no status change, no e-mail).
  // approve / reject change the status; only `reason` is e-mailed to the investor.
  const handleReview = async (action) => {
    const text = reviewNotes.trim();
    if (action === "reject" && !text) {
      notify("error", t("investorAdmin.list.reasonRejectPrompt"));
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/investor/approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: selected.id,
          action,
          notes: text,
          ...(action === "reject" ? { reason: text } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) throw new Error(data?.error || "failed");
      notify("success", action === "recommend"
        ? t("investorAdmin.review.recommendedForApproval")
        : action === "approve" ? t("investorAdmin.list.actionDone") : t("investorAdmin.review.rejected"));
      setSelected(null);
      refresh();
    } catch (err) {
      notify("error", err?.message || t("investorAdmin.list.actionFailed"));
    }
    setSaving(false);
  };

  if (loading) {
    return <><div className="min-h-[60vh] flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-[var(--brand-orange)]"/></div></>;
  }

  if (selected) {
    return (
      <>
        <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-6">
          <button onClick={() => setSelected(null)} className="text-xs font-bold text-[var(--brand-orange)] hover:underline flex items-center gap-1"><ArrowLeft className="w-3 h-3"/>{t("investorAdmin.review.backToList")}</button>

          <AppCard padding="lg">
            <div className="flex items-start gap-4 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-brand-orange/10 border border-brand-orange/20 flex items-center justify-center">
                <Building2 className="w-7 h-7 text-[var(--brand-orange)]"/>
              </div>
              <div>
                <h2 className="text-lg font-black text-[var(--text-primary)] uppercase">{selected.organization_name || selected.name}</h2>
                <p className="text-xs text-[var(--text-secondary)]">{selected.name} · {selected.email}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mb-6">
              {[
                { label: t("investorAdmin.review.status"), value: selected.qualification_status || selected.approval_status, icon: Clock },
                { label: t("investorAdmin.review.website"), value: selected.website || "—", icon: Globe },
                { label: t("investorAdmin.review.linkedin"), value: selected.linkedin || "—", icon: Link },
                { label: t("investorAdmin.review.investmentExperience"), value: selected.investment_experience || "—", icon: FileText },
                { label: t("investorAdmin.review.completion"), value: `${selected.profile_completion || 0}%`, icon: Target },
              ].map((metric, i) => (
                <div key={i} className="p-3 rounded-xl bg-[var(--surface-3)]">
                  <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest flex items-center gap-1"><metric.icon className="w-3 h-3"/>{metric.label}</p>
                  <p className="text-xs font-bold text-[var(--text-primary)] mt-1 line-clamp-2">{metric.value}</p>
                </div>
              ))}
            </div>

            {selected.biography && (
              <div className="mb-6">
                <p className="text-[11px] font-bold text-[var(--text-primary)] uppercase tracking-wide mb-2">{t("investorAdmin.review.biography")}</p>
                <p className="text-xs text-[var(--text-primary)]">{selected.biography}</p>
              </div>
            )}

            <div>
              <p className="text-[11px] font-bold text-[var(--text-primary)] uppercase tracking-wide mb-2 flex items-center gap-1"><MessageSquare className="w-3 h-3"/>{t("investorAdmin.review.reviewNotes")}</p>
              <textarea value={reviewNotes} onChange={event => setReviewNotes(event.target.value)}
                rows={3} placeholder={t("investorAdmin.review.reviewNotesPlaceholder")}
                className="w-full px-4 py-3 bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl text-sm font-bold text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none resize-none"/>
            </div>
          </AppCard>

          <div className="flex gap-3 justify-end">
            <AppButton variant="secondary" icon={XCircle} onClick={() => handleReview("reject")} disabled={saving} style={{color:"var(--chart-danger)"}}>
              {t("investorAdmin.review.reject")}
            </AppButton>
            <AppButton variant="secondary" icon={MessageSquare} onClick={() => handleReview("recommend")} disabled={saving}>
              {saving ? t("investorAdmin.review.saving") : t("investorAdmin.review.recommendApproval")}
            </AppButton>
            <AppButton variant="primary" icon={CheckCircle2} onClick={() => handleReview("approve")} disabled={saving}>
              {t("investorAdmin.list.approve")}
            </AppButton>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center gap-4">
          <button onClick={goBack} className="p-2"><ArrowLeft className="w-5 h-5"/></button>
          <div>
            <h1 className="text-xl font-black text-[var(--text-primary)] uppercase">{t("investorAdmin.review.title")}</h1>
            <p className="text-xs text-[var(--text-secondary)]">{t("investorAdmin.review.subtitle")}</p>
          </div>
        </div>

        {investors.length === 0 ? (
          <div className="text-center py-20">
            <Shield className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-4"/>
            <p className="text-sm font-bold text-[var(--text-secondary)]">{t("investorAdmin.review.noPendingReviews")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {investors.map(investor => (
              <AppCard key={investor.id} padding="md" hover onClick={() => fetchDetail(investor)}>
                <div className="flex items-center justify-between cursor-pointer">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                      <Building2 className="w-5 h-5 text-amber-400"/>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[var(--text-primary)]">{investor.organization_name || investor.name}</p>
                      <p className="text-[10px] text-[var(--text-secondary)]">{investor.email} · {investor.profile_completion || 0}% {t("investorAdmin.review.complete")}</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase bg-amber-500/10 text-amber-400">{t("investorAdmin.review.pendingReview")}</span>
                </div>
              </AppCard>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
