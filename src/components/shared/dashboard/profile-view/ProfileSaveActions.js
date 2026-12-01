"use client";

import { AlertCircle, CheckCircle2, Save } from "lucide-react";

// The save banner and the save button at the bottom of the profile form. The bar
// stays in view while the form is long, so saving never means scrolling back down.

export default function ProfileSaveActions({ t, saveMessage, saving, onSave }) {
  return (
    <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)]/90 backdrop-blur px-4 py-3 shadow-xl">
      {saveMessage && (
        <div
          role="status"
          className={`mr-auto flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-bold ${
            saveMessage.type === "success"
              ? "bg-emerald-500/10 text-emerald-400"
              : "bg-rose-500/10 text-rose-400"
          }`}
        >
          {saveMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <AlertCircle className="w-4 h-4" />
          )}
          {saveMessage.text}
        </div>
      )}
      <button
        onClick={onSave}
        disabled={saving}
        className="flex items-center gap-2 px-6 py-2.5 bg-[var(--brand-orange)] text-black rounded-xl text-sm font-bold hover:brightness-110 transition-all disabled:opacity-30"
      >
        <Save className="w-4 h-4" /> {saving ? t("adminMisc.profile.saving") : t("adminMisc.profile.saveChanges")}
      </button>
    </div>
  );
}
