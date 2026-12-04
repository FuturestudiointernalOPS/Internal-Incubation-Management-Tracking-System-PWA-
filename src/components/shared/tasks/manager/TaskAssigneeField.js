"use client";

import StaffPicker from "@/components/shared/people/StaffPicker";

/**
 * TaskAssigneeField — "Assign to" for a project task, searching every ImpactOS
 * staff member by name or email (not only the project's current members).
 *
 * Empty means "myself", as before. Assigning someone who is not yet on the
 * project adds them to it on the server (see allowProjectTaskAssignment), and
 * they still accept or decline the task.
 *
 * Props:
 *   value         — the assignee's cid, or "" / null for myself
 *   onChange(cid) — "" when cleared
 *   projectMembers — known members, used to show a name for the current value
 *   fallbackName  — the current assignee's name when not among the members
 *   t             — the translator
 *   labelClassName, wrapperClassName — the host form's styling
 */
export default function TaskAssigneeField({
  value,
  onChange,
  projectMembers = [],
  fallbackName,
  t,
  labelClassName,
  wrapperClassName,
}) {
  const member = value
    ? projectMembers.find(
        (candidate) => String(candidate.member_id || candidate.user_cid) === String(value),
      )
    : null;
  const selected = value
    ? { cid: value, name: member?.name || fallbackName || value, email: member?.email || null }
    : null;

  return (
    <div className={wrapperClassName}>
      <span className={labelClassName}>{t("common.taskEditor.fields.assignee")}</span>
      <StaffPicker
        value={selected}
        onChange={(person) => onChange(person ? person.cid : "")}
        placeholder={t("common.staffPicker.assigneePlaceholder")}
      />
      {!selected && (
        <p className="mt-1 text-[10px] font-medium text-[var(--text-secondary)]">
          {t("common.staffPicker.selfHint")}
        </p>
      )}
    </div>
  );
}
