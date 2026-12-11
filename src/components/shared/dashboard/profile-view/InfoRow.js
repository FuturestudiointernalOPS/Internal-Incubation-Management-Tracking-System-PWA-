"use client";

/** One labelled profile field: an icon + label, then a value or an input. */
export default function InfoRow({ icon: Icon, label, value, editable, onChange }) {
  return (
    <div className="space-y-1.5">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
        <Icon className="w-3.5 h-3.5" /> {label}
      </p>
      {editable ? (
        <input
          defaultValue={value}
          onChange={(event) => onChange?.(event.target.value)}
          className="w-full bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[var(--text-primary)] outline-none hover:border-[var(--text-tertiary)] focus:border-[var(--brand-orange)] focus:ring-2 focus:ring-brand-orange/20 transition-all"
        />
      ) : (
        <p className="text-sm font-semibold text-[var(--text-primary)] bg-[var(--surface-2)] rounded-xl px-3.5 py-2.5 border border-[var(--border-primary)]">
          {value || "—"}
        </p>
      )}
    </div>
  );
}
