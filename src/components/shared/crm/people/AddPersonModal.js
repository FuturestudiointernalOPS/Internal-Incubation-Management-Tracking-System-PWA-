"use client";

/**
 * "Add contact" on the People list. The server decides whether the person
 * already exists (POST /api/crm/people → services/crm/addPerson):
 *   exists       → we open the existing person, nothing is created
 *   phone_match  → we ask before linking; on yes the email becomes an alternative
 *   conflict     → nothing is merged, the pair waits in Duplicates
 *   created      → a new member
 */
import { useState } from "react";
import AppModal from "@/components/ui/AppModal";
import AppInput from "@/components/ui/AppInput";
import AppButton from "@/components/ui/AppButton";
import { useDialogs } from "@/components/ui/DialogProvider";

const EMPTY = { name: "", email: "", phone: "", whatsapp: "", organisation: "", jobTitle: "", description: "", howWeMet: "" };
const TEXT_FIELDS = [
  ["name", "crm.people.addPerson.name", "text", true],
  ["email", "crm.people.addPerson.email", "email", true],
  ["phone", "crm.people.addPerson.phone", "tel"],
  ["whatsapp", "crm.people.addPerson.whatsapp", "tel"],
  ["organisation", "crm.people.addPerson.organisation", "text"],
  ["jobTitle", "crm.people.addPerson.jobTitle", "text"],
];
const AREA_FIELDS = [
  ["description", "crm.people.addPerson.description"],
  ["howWeMet", "crm.people.addPerson.howWeMet"],
];

async function post(body) {
  const response = await fetch("/api/crm/people", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return response.json();
}

export default function AddPersonModal({ t, onClose, onAdded, onOpenExisting }) {
  const { alert, confirm } = useDialogs();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const set = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    try {
      let data = await post(form);
      if (data.success && data.status === "phone_match") {
        const link = await confirm({ message: t("crm.people.addPerson.phoneMatch", { name: data.name || data.cid }) });
        if (!link) return;
        data = await post({ ...form, confirmLinkTo: data.cid });
      }
      if (!data.success) return void (await alert({ message: t(data.error || "errors.somethingWrong") }));
      if (data.status === "exists") {
        await alert({ message: t("crm.people.addPerson.exists") });
        return onOpenExisting(data.cid);
      }
      if (data.status === "conflict") return void (await alert({ message: t("crm.people.addPerson.conflict") }));
      await alert({ message: t(data.status === "linked" ? "crm.people.addPerson.linked" : "crm.people.addPerson.created") });
      onAdded(data.cid);
    } catch {
      await alert({ message: t("errors.somethingWrong") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppModal isOpen onClose={onClose} title={t("crm.people.addPerson.title")}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {TEXT_FIELDS.map(([field, label, type, required]) => (
            <AppInput key={field} label={t(label)} type={type} value={form[field]} onChange={set(field)} required={required} />
          ))}
        </div>
        {AREA_FIELDS.map(([field, label]) => (
          <label key={field} className="block">
            <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1 uppercase tracking-wide">{t(label)}</span>
            <textarea
              value={form[field]}
              onChange={set(field)}
              rows={2}
              className="w-full rounded-lg bg-[var(--surface-2)] border border-[var(--border-primary)] text-[var(--text-primary)] text-sm px-3 py-2 focus:outline-none focus:ring-2 focus:ring-[var(--brand-orange)]/40 resize-none"
            />
          </label>
        ))}
        <p className="text-xs text-[var(--text-secondary)]">{t("crm.people.addPerson.hint")}</p>
        <div className="flex justify-end gap-3">
          <AppButton type="button" variant="secondary" onClick={onClose} disabled={saving}>{t("common.cancel")}</AppButton>
          <AppButton type="submit" disabled={saving}>{saving ? t("common.saving") : t("crm.people.addPerson.submit")}</AppButton>
        </div>
      </form>
    </AppModal>
  );
}
