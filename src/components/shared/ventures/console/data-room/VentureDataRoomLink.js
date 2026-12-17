"use client";

import { AlertTriangle, ExternalLink, Link2, Loader2, Pencil, ShieldCheck, Trash2 } from "lucide-react";
import { useApi } from "@/lib/hooks/useApi";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useI18n } from "@/lib/i18n";
import { notify } from "@/lib/notify";

/**
 * THE DATA ROOM, AS ONE DOOR.
 *
 * The staff tab does not hold the catalogue: it names the room — the same
 * heading and the same sentence the full Data Room carries, so the two are
 * recognisably one thing — and under it, the single link to where the Venture's
 * information actually lives, outside the platform.
 *
 * The button asks for that link; once there is one, the card IS the link, and
 * whoever may set it can change or remove it. Everyone else reads it.
 *
 * The full Data Room (founder workspace, admin, investor diligence) is
 * untouched: documents are still filed, reviewed and granted there.
 */

const pickLink = (payload) =>
  payload?.success ? { can_edit: Boolean(payload.can_edit), link: payload.link || null } : null;

export default function VentureDataRoomLink({ ventureId, className = "" }) {
  const { t } = useI18n();
  const { confirm, prompt } = useDialogs();

  const { data, loading, error, status, refresh } = useApi(
    ventureId ? `/api/ventures/${ventureId}/data-room/link` : null,
    { defaultValue: null, transform: pickLink, deps: [ventureId] },
  );

  const link = data?.link || null;
  const canEdit = data?.can_edit === true;

  const save = async (url) => {
    const response = await fetch(`/api/ventures/${ventureId}/data-room/link`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!payload.success) {
      notify("error", t(payload.error || "dataRoom.errors.saveFailed"));
      return;
    }
    refresh();
  };

  const ask = async () => {
    const url = await prompt({
      message: t("dataRoom.external.prompt"),
      hint: t("dataRoom.external.promptHint"),
      defaultValue: link?.url || "",
      placeholder: "https://…",
      required: true,
      validate: (value) =>
        /^https?:\/\/\S+$/i.test(String(value || "").trim()) ? null : t("dataRoom.errors.linkInvalid"),
    });
    if (url === null) return;
    await save(url.trim());
  };

  const remove = async () => {
    if (!(await confirm({ message: t("dataRoom.external.removeConfirm"), tone: "danger" }))) return;
    await save("");
  };

  return (
    <div className={`space-y-6 ${className}`}>
      {/* ── The header, unchanged: the room is still the room ── */}
      <div>
        <h2 className="text-base font-black text-[var(--text-primary)] flex items-center gap-2">
          <ShieldCheck size={18} className="text-[var(--brand-orange)]" /> {t("dataRoom.title")}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t("dataRoom.subtitle")}</p>
      </div>

      {/* ── The one door under it ── */}
      {loading ? (
        <div className="py-10 text-center">
          <Loader2 className="animate-spin mx-auto text-[var(--brand-orange)]" size={20} />
        </div>
      ) : !data ? (
        <div className="rounded-2xl border border-[var(--border-primary)] bg-surface-2 p-6 text-center space-y-2">
          <AlertTriangle size={20} className="mx-auto text-rose-400" />
          <p className="text-[11px] text-[var(--text-secondary)] break-words">
            {status === 404 ? t("errors.notFound") : error || t("dataRoom.errors.loadFailed")}
          </p>
        </div>
      ) : link ? (
        <div className="rounded-2xl border border-[var(--border-primary)] bg-surface-2 p-5 space-y-3">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-bold text-[var(--brand-orange)] hover:underline break-all"
          >
            <ExternalLink size={15} className="shrink-0" />
            {link.label || t("dataRoom.external.open")}
          </a>
          <p className="text-[11px] text-[var(--text-secondary)] break-all">{link.url}</p>

          {canEdit ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={ask} className="stf-btn sm">
                <Pencil size={12} /> {t("dataRoom.external.change")}
              </button>
              <button type="button" onClick={remove} className="stf-btn sm">
                <Trash2 size={12} /> {t("dataRoom.external.remove")}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="rounded-2xl border border-[var(--border-primary)] bg-surface-2 p-8 text-center space-y-3">
          <Link2 size={26} className="mx-auto text-[var(--text-secondary)]" />
          <p className="text-xs font-bold text-[var(--text-primary)]">{t("dataRoom.external.empty")}</p>
          <p className="text-[11px] text-[var(--text-secondary)]">{t("dataRoom.external.emptyHint")}</p>
          {canEdit ? (
            <button
              type="button"
              onClick={ask}
              className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-orange)] text-black text-xs font-extrabold uppercase tracking-wide"
            >
              <Link2 size={14} /> {t("dataRoom.external.add")}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
