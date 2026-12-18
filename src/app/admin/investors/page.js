"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Building2, CheckCircle2, XCircle,
  Search, Loader2, Clock, Ban, Check, Copy, RefreshCw, X, UserPlus,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";
import AppButton from "@/components/ui/AppButton";
import { useApi } from "@/lib/hooks/useApi";
import { usePermissions } from "@/lib/PermissionProvider";
import { useDialogs } from "@/components/ui/DialogProvider";
import { notify } from "@/components/shared/notify";

const STATUS_ICONS = {
  pending_review: { icon: Clock, color: "text-amber-400" },
  approved: { icon: CheckCircle2, color: "text-emerald-400" },
  rejected: { icon: XCircle, color: "text-rose-400" },
  suspended: { icon: Ban, color: "text-slate-400" },
};

const STATUS_LABELS = {
  pending_review: "investorAdmin.list.statusPendingReview",
  approved: "investorAdmin.list.statusApproved",
  rejected: "investorAdmin.list.statusRejected",
  suspended: "investorAdmin.list.statusSuspended",
};

// The filter tabs. `?status=` in the address (e.g. from the executive
// dashboard's "Verified Investors" card) preselects one of them.
const STATUS_FILTERS = ["all", "pending_review", "approved", "suspended", "rejected"];

const CONFIRM_KEYS = {
  approve: "investorAdmin.list.confirmApprove",
  reject: "investorAdmin.list.confirmReject",
  suspend: "investorAdmin.list.confirmSuspend",
};

const ACTION_LABELS = {
  approve: "investorAdmin.list.actionApproved",
  reject: "investorAdmin.list.actionRejected",
  suspend: "investorAdmin.list.actionSuspended",
};

// Module scope on purpose: the hook keys its internal callback on this function,
// so an inline arrow would give it a new identity on every render and refetch in
// a loop.
const pickInvestors = (payload) => (payload?.success ? payload.investors || [] : []);

export default function AdminInvestorsPage() {
  const searchParams = useSearchParams();
  const [statusFilter, setStatusFilter] = useState(() => {
    const requested = searchParams.get("status");
    return STATUS_FILTERS.includes(requested) ? requested : "all";
  });
  const [search, setSearch] = useState("");
  const [acting, setActing] = useState(null);
  const [detail, setDetail] = useState(null);
  const { t } = useI18n();
  const { can } = usePermissions();
  const { confirm, prompt } = useDialogs();
  // The API behind the "add investor" link requires investor.create or
  // settings.edit; the button opens on exactly those rights.
  const canCreateInvestor = can("investor", "create") || can("settings", "edit");

  // The "add an investor" link: its own small state, so opening it never touches
  // the list. `runId` is kept to rotate the link (regenerate).
  const [link, setLink] = useState({ open: false, url: "", runId: null, loading: false, error: "" });
  const [copied, setCopied] = useState(false);

  // The loader's work — each filter/search combination caching under its own URL,
  // the cache-first paint, discarding a stale response, the background refresh —
  // belongs to the hook, so the screen keeps no list state of its own and never
  // sets state from an effect. The filter and the search term stay plain
  // dependencies.
  const { data: investors, loading, refresh } = useApi(
    `/api/investor/approval?status=${statusFilter}${search ? `&search=${encodeURIComponent(search)}` : ""}`,
    { defaultValue: [], transform: pickInvestors, deps: [statusFilter, search] },
  );

  // Every unfiltered row feeds the tab counts, so they stay right whichever tab
  // is open (the filtered list above only holds the current tab's rows).
  const { data: allInvestors, refresh: refreshAll } = useApi("/api/investor/approval?status=all", {
    defaultValue: [],
    transform: pickInvestors,
  });

  const handleAction = async (profileId, action, notes) => {
    // Approve / reject / suspend e-mail the investor: never fire on a stray click.
    // Reject and suspend ask for a reason, which is what the investor is told.
    let reason;
    if (action === "approve") {
      if (!(await confirm({ message: t(CONFIRM_KEYS.approve) }))) return;
    } else {
      reason = await prompt({
        message: t(action === "reject" ? "investorAdmin.list.reasonRejectPrompt" : "investorAdmin.list.reasonSuspendPrompt"),
        inputLabel: t("investorAdmin.list.reasonLabel"),
        placeholder: t("investorAdmin.list.reasonHint"),
        tone: "danger",
        required: true,
      });
      if (!reason) return;
    }
    setActing(profileId);
    try {
      const res = await fetch("/api/investor/approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, action, ...(reason ? { reason } : {}), ...(notes ? { notes } : {}) }),
      });
      const data = await res.json();
      if (data.success) {
        notify("success", t("investorAdmin.list.actionDone", { action: t(ACTION_LABELS[action]) }));
        setDetail(null);
        refresh();
        refreshAll();
      } else {
        notify("error", (data.error && t(data.error)) || t("investorAdmin.list.actionFailed"));
      }
    } catch (_) {
      notify("error", t("errors.networkError"));
    }
    setActing(null);
  };

  // Internal opinion only: no status change, nothing e-mailed.
  const handleRecommend = async (profileId, notes) => {
    setActing(profileId);
    try {
      const res = await fetch("/api/investor/approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile_id: profileId, action: "recommend", notes }),
      });
      const data = await res.json();
      if (data.success) {
        notify("success", t("investorAdmin.list.recommendedSaved"));
        setDetail(null);
        refresh();
        refreshAll();
      } else {
        notify("error", (data.error && t(data.error)) || t("investorAdmin.list.actionFailed"));
      }
    } catch (_) {
      notify("error", t("errors.networkError"));
    }
    setActing(null);
  };

  const counts = {
    all: allInvestors.length,
    pending_review: allInvestors.filter(i => i.approval_status === "pending_review").length,
    approved: allInvestors.filter(i => i.approval_status === "approved").length,
    suspended: allInvestors.filter(i => i.approval_status === "suspended").length,
    rejected: allInvestors.filter(i => i.approval_status === "rejected").length,
  };
  const toReview = allInvestors.filter(i => i.approval_status === "pending_review");
  const recentDecisions = allInvestors
    .filter(i => i.reviewed_at && i.approval_status !== "pending_review")
    .sort((x, y) => new Date(y.reviewed_at) - new Date(x.reviewed_at))
    .slice(0, 5);
  const [detailNotes, setDetailNotes] = useState("");
  const openDetail = (inv) => { setDetail(inv); setDetailNotes(inv.review_notes || ""); };
  const TILES = [
    ["pending_review", Clock, "text-amber-400"],
    ["approved", CheckCircle2, "text-emerald-400"],
    ["suspended", Ban, "text-slate-400"],
    ["rejected", XCircle, "text-rose-400"],
  ];

  const openInvestorLink = async () => {
    setCopied(false);
    setLink({ open: true, url: "", runId: null, loading: true, error: "" });
    try {
      const res = await fetch("/api/platform/seed/investor-application", { method: "POST" });
      const data = await res.json();
      if (data.success && data.slug) {
        setLink({ open: true, url: `${window.location.origin}/s/${data.slug}`, runId: data.run_id, loading: false, error: "" });
      } else {
        setLink({ open: true, url: "", runId: null, loading: false, error: t(data.error || "") || data.error || t("investorAdmin.list.linkFailed") });
      }
    } catch (_) {
      setLink({ open: true, url: "", runId: null, loading: false, error: t("investorAdmin.list.linkFailed") });
    }
  };

  const copyInvestorLink = async () => {
    if (!link.url) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (_) {}
  };

  const regenerateInvestorLink = async () => {
    if (!link.runId) return;
    if (!(await confirm({ message: t("investorAdmin.list.regenerateConfirm"), tone: "danger" }))) return;
    setCopied(false);
    setLink((prev) => ({ ...prev, loading: true, error: "" }));
    try {
      const res = await fetch("/api/platform/form-runs?action=regenerate_link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: link.runId }),
      });
      const data = await res.json();
      if (data.success && data.public_slug) {
        setLink((prev) => ({ ...prev, url: `${window.location.origin}/s/${data.public_slug}`, loading: false, error: "" }));
      } else {
        setLink((prev) => ({ ...prev, loading: false, error: t(data.error || "") || data.error || t("investorAdmin.list.linkFailed") }));
      }
    } catch (_) {
      setLink((prev) => ({ ...prev, loading: false, error: t("investorAdmin.list.linkFailed") }));
    }
  };

  return (
    <>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[var(--brand-orange)]/10 text-[var(--brand-orange)] flex items-center justify-center text-sm font-black">I</span>
            <div>
              <h1 className="text-xl font-black text-[var(--text-primary)] uppercase tracking-tight">{t("investorAdmin.list.sectionTitle")}</h1>
              <p className="text-sm text-[var(--text-secondary)]">{t("investorAdmin.list.sectionSubtitle")}</p>
            </div>
          </div>
          {canCreateInvestor && (
            <AppButton variant="primary" size="sm" icon={UserPlus} onClick={openInvestorLink}>
              {t("investorAdmin.list.addInvestor")}
            </AppButton>
          )}
        </div>

        {/* TILES */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {TILES.map(([key, Icon, color]) => (
            <button key={key} onClick={() => setStatusFilter(key)}
              className={`text-left p-4 rounded-2xl border bg-[var(--surface-2)] transition-all hover:border-[var(--brand-orange)]/50 ${statusFilter === key ? "border-[var(--brand-orange)]" : "border-[var(--border-primary)]"}`}>
              <p className="text-sm font-bold text-[var(--text-secondary)] flex items-center gap-2"><Icon className={`w-4 h-4 ${color}`} />{t(STATUS_LABELS[key])}</p>
              <p className="text-3xl font-black text-[var(--text-primary)] mt-1">{counts[key] || 0}</p>
            </button>
          ))}
        </div>

        {/* CARDS */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-2)]">
            <h2 className="text-sm font-black uppercase tracking-wide text-[var(--text-primary)] mb-3">{t("investorAdmin.list.toReview")}</h2>
            {toReview.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">{t("investorAdmin.list.nothingToReview")}</p>
            ) : (
              <ul className="space-y-2">
                {toReview.slice(0, 5).map(inv => (
                  <li key={inv.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[var(--surface-3)]">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] truncate">{inv.organization_name || inv.name}</p>
                      <p className="text-xs text-[var(--text-secondary)] truncate">{inv.email} · {inv.profile_completion || 0}%
                        {inv.qualification_status === "recommended" ? ` · ${t("investorAdmin.list.qualRecommended")}` : ""}</p>
                    </div>
                    <AppButton variant="secondary" size="sm" onClick={() => openDetail(inv)}>{t("investorAdmin.list.review")}</AppButton>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="space-y-4">
            <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-2)]">
              <h2 className="text-sm font-black uppercase tracking-wide text-[var(--text-primary)] mb-1">{t("investorAdmin.list.applicationLink")}</h2>
              <p className="text-sm text-[var(--text-secondary)] mb-3">{t("investorAdmin.list.applicationLinkHint")}</p>
              {canCreateInvestor && (
                <AppButton variant="secondary" size="sm" icon={Copy} onClick={openInvestorLink}>{t("investorAdmin.list.getLink")}</AppButton>
              )}
            </div>
            <div className="p-5 rounded-2xl border border-[var(--border-primary)] bg-[var(--surface-2)]">
              <h2 className="text-sm font-black uppercase tracking-wide text-[var(--text-primary)] mb-3">{t("investorAdmin.list.recentDecisions")}</h2>
              {recentDecisions.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">{t("investorAdmin.list.noDecisions")}</p>
              ) : (
                <ul className="space-y-2">
                  {recentDecisions.map(inv => (
                    <li key={inv.id} className="text-sm">
                      <p className="font-bold text-[var(--text-primary)] truncate">{inv.organization_name || inv.name}</p>
                      <p className="text-xs text-[var(--text-secondary)]">{t("investorAdmin.list.decisionBy", { status: t(STATUS_LABELS[inv.approval_status]), name: inv.reviewed_by || "—" })}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* FILTERS */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("investorAdmin.list.filterLabel")}>
            {STATUS_FILTERS.map(statusOption => (
              <button
                key={statusOption}
                onClick={() => setStatusFilter(statusOption)}
                className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  statusFilter === statusOption
                    ? "bg-[var(--brand-orange)] text-white"
                    : "bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {statusOption === "all" ? t("investorAdmin.list.all") : t(STATUS_LABELS[statusOption])}
                <span className="ml-2 opacity-60">{counts[statusOption] || 0}</span>
              </button>
            ))}
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-tertiary)]" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder={t("investorAdmin.list.searchPlaceholder")}
              className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl text-xs font-bold text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none focus:border-brand-orange/60"
            />
          </div>
        </div>

        {/* TABLE */}
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-[var(--brand-orange)]" />
          </div>
        ) : investors.length === 0 ? (
          <div className="text-center py-16">
            <Building2 className="w-12 h-12 text-[var(--text-tertiary)] mx-auto mb-4" />
            <p className="text-sm font-bold text-[var(--text-secondary)]">{t("investorAdmin.list.noInvestors")}</p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] text-xs font-bold uppercase tracking-widest text-[var(--text-secondary)]">
                    <th className="text-left px-5 py-3">{t("investorAdmin.list.name")}</th>
                    <th className="text-left px-5 py-3">{t("investorAdmin.list.email")}</th>
                    <th className="text-left px-5 py-3">{t("investorAdmin.list.status")}</th>
                    <th className="text-left px-5 py-3">{t("investorAdmin.list.qualification")}</th>
                    <th className="text-left px-5 py-3">{t("investorAdmin.list.completion")}</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {investors.map(inv => {
                    const StatusIcon = STATUS_ICONS[inv.approval_status]?.icon || Clock;
                    const statusColor = STATUS_ICONS[inv.approval_status]?.color || "text-slate-400";
                    return (
                      <tr
                        key={inv.id}
                        onClick={() => openDetail(inv)}
                        className="border-b border-[var(--border-primary)]/50 cursor-pointer hover:bg-[var(--surface-3)]/50 transition-all group"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-brand-orange/10 text-[var(--brand-orange)] group-hover:scale-110 transition-transform">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div>
                              <p className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--brand-orange)] transition-colors">
                                {inv.organization_name || inv.name}
                              </p>
                              {inv.review_notes && (
                                <p className="text-xs text-amber-400 font-medium">{t("investorAdmin.list.hasReviewNotes")}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-[var(--text-secondary)] font-medium">
                          {inv.email}
                        </td>
                        <td className="px-5 py-3">
                          <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2 py-1 rounded ${statusColor} bg-opacity-10`}>
                            <StatusIcon className="w-3 h-3" />
                            {t(STATUS_LABELS[inv.approval_status])}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs font-bold px-2 py-1 rounded bg-[var(--surface-2)] text-[var(--text-secondary)]">
                            {inv.qualification_status === "recommended" ? t("investorAdmin.list.qualRecommended") : (inv.qualification_status || "—")}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-[var(--text-secondary)] font-medium">
                          {inv.profile_completion || 0}%
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap" onClick={e => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-2">
                            {inv.approval_status === "pending_review" && (
                              <>
                                <AppButton
                                  variant="primary"
                                  size="sm"
                                  icon={CheckCircle2}
                                  onClick={() => handleAction(inv.id, "approve")}
                                  disabled={acting === inv.id}
                                >
                                  {t("investorAdmin.list.approve")}
                                </AppButton>
                                <AppButton
                                  variant="secondary"
                                  size="sm"
                                  icon={XCircle}
                                  onClick={() => handleAction(inv.id, "reject")}
                                  disabled={acting === inv.id}
                                  style={{ color: "var(--chart-danger)" }}
                                >
                                  {t("investorAdmin.list.reject")}
                                </AppButton>
                              </>
                            )}
                            {inv.approval_status === "approved" && (
                              <AppButton
                                variant="secondary"
                                size="sm"
                                icon={Ban}
                                onClick={() => handleAction(inv.id, "suspend")}
                                disabled={acting === inv.id}
                              >
                                {t("investorAdmin.list.suspend")}
                              </AppButton>
                            )}
                            {inv.approval_status === "suspended" && (
                              <AppButton
                                variant="primary"
                                size="sm"
                                icon={CheckCircle2}
                                onClick={() => handleAction(inv.id, "approve")}
                                disabled={acting === inv.id}
                              >
                                {t("investorAdmin.list.reactivate")}
                              </AppButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Detail Modal */}
        {detail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setDetail(null)} />
            <div className="relative w-full max-w-lg bg-[var(--surface-1)] border border-[var(--border-primary)] rounded-2xl shadow-2xl max-h-[85vh] overflow-y-auto">
              <div className="sticky top-0 bg-[var(--surface-1)] flex items-center justify-between px-6 py-4 border-b border-[var(--border-primary)]">
                <h3 className="text-sm font-black text-[var(--text-primary)] uppercase">{detail.organization_name || detail.name}</h3>
                <button onClick={() => setDetail(null)} className="p-1.5 rounded-lg hover:bg-[var(--surface-3)]">✕</button>
              </div>
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  {[
                    [t("investorAdmin.list.name"), detail.name], [t("investorAdmin.list.email"), detail.email],
                    [t("investorAdmin.list.status"), t(STATUS_LABELS[detail.approval_status])], [t("investorAdmin.list.qualification"), detail.qualification_status === "recommended" ? t("investorAdmin.list.qualRecommended") : (detail.qualification_status || "—")],
                    [t("investorAdmin.list.website"), detail.website || "—"], [t("investorAdmin.list.linkedIn"), detail.linkedin || "—"],
                    [t("investorAdmin.list.completion"), `${detail.profile_completion || 0}%`],
                  ].map(([label, value], i) => (
                    <div key={i} className="p-3 rounded-xl bg-[var(--surface-3)]">
                      <p className="text-[10px] font-bold text-[var(--text-secondary)] uppercase tracking-widest">{label}</p>
                      <p className="text-xs font-bold text-[var(--text-primary)] mt-1">{value}</p>
                    </div>
                  ))}
                </div>
                {detail.biography && <div><p className="text-[11px] font-bold text-[var(--text-primary)] uppercase tracking-wide mb-1">{t("investorAdmin.list.biography")}</p><p className="text-xs text-[var(--text-primary)]">{detail.biography}</p></div>}
                {detail.investment_experience && <div><p className="text-[11px] font-bold text-[var(--text-primary)] uppercase tracking-wide mb-1">{t("investorAdmin.list.experience")}</p><p className="text-xs text-[var(--text-primary)]">{detail.investment_experience}</p></div>}
                <div>
                  <p className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wide mb-1">{t("investorAdmin.list.notesLabel")}</p>
                  <p className="text-xs text-[var(--text-secondary)] mb-2">{t("investorAdmin.list.notesHint")}</p>
                  <textarea value={detailNotes} onChange={e => setDetailNotes(e.target.value)} rows={3}
                    placeholder={t("investorAdmin.list.notesPlaceholder")}
                    className="w-full px-3 py-2 bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] outline-none resize-none" />
                  {detail.reviewed_by && <p className="text-xs text-[var(--text-tertiary)] mt-1">{t("investorAdmin.list.reviewedBy")} {detail.reviewed_by}</p>}
                </div>
                {detail.approval_status === "pending_review" && (
                  <div className="flex flex-wrap gap-2 justify-end">
                    <AppButton variant="secondary" size="sm" icon={XCircle} disabled={acting === detail.id} style={{ color: "var(--chart-danger)" }}
                      onClick={() => handleAction(detail.id, "reject", detailNotes)}>{t("investorAdmin.list.reject")}</AppButton>
                    <AppButton variant="secondary" size="sm" disabled={acting === detail.id}
                      onClick={() => handleRecommend(detail.id, detailNotes)}>{t("investorAdmin.list.recommend")}</AppButton>
                    <AppButton variant="primary" size="sm" icon={CheckCircle2} disabled={acting === detail.id}
                      onClick={() => handleAction(detail.id, "approve", detailNotes)}>{t("investorAdmin.list.approve")}</AppButton>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Add Investor — the execution link handed to a prospective investor */}
        {canCreateInvestor && link.open && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setLink((prev) => ({ ...prev, open: false }))} />
            <div className="relative w-full max-w-lg bg-[var(--surface-1)] border border-[var(--border-primary)] rounded-2xl shadow-2xl">
              <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-primary)]">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[var(--brand-orange)]" />
                  <h3 className="text-sm font-black text-[var(--text-primary)] uppercase">{t("investorAdmin.list.addInvestor")}</h3>
                </div>
                <button onClick={() => setLink((prev) => ({ ...prev, open: false }))} className="p-1.5 rounded-lg hover:bg-[var(--surface-3)]"><X className="w-4 h-4" /></button>
              </div>
              <div className="p-6 space-y-4">
                <p className="text-xs text-[var(--text-secondary)]">{t("investorAdmin.list.addInvestorHint")}</p>

                {link.loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--brand-orange)]" />
                  </div>
                ) : link.error ? (
                  <p className="text-xs font-bold text-rose-400">{link.error}</p>
                ) : (
                  <>
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--surface-3)] border border-[var(--border-primary)]">
                      <span className="flex-1 text-xs font-bold text-[var(--text-primary)] break-all">{link.url}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AppButton variant="primary" size="sm" icon={copied ? Check : Copy} onClick={copyInvestorLink}>
                        {copied ? t("investorAdmin.list.linkCopied") : t("investorAdmin.list.copyLink")}
                      </AppButton>
                      <AppButton variant="secondary" size="sm" icon={RefreshCw} onClick={regenerateInvestorLink}>
                        {t("investorAdmin.list.regenerateLink")}
                      </AppButton>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
