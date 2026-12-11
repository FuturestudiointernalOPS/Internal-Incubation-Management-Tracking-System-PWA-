"use client";

/** A titled card wrapping a group of profile fields. */
export default function SectionCard({ title, icon: Icon, children, className = "" }) {
  return (
    <section
      className={`bg-[var(--bg-tertiary)] border border-[var(--border-primary)] rounded-2xl p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-center gap-3 mb-5">
        <span className="w-9 h-9 rounded-xl bg-brand-orange/10 flex items-center justify-center shrink-0">
          <Icon className="w-4 h-4 text-[var(--brand-orange)]" />
        </span>
        <h3 className="text-base font-extrabold tracking-tight text-[var(--text-primary)]">{title}</h3>
      </div>
      {children}
    </section>
  );
}
