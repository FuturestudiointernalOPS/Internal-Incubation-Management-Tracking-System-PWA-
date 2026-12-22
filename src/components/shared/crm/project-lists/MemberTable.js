"use client";

import { useMemo, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import AppTable from "@/components/ui/AppTable";
import { useI18n } from "@/lib/i18n";
import { isOverdue, toDateInputValue } from "@/components/shared/crm/nextActionState";
import MemberStepsModal from "./steps/MemberStepsModal";
import { displayFieldValue, parseJson } from "./projectListApi";

export default function MemberTable({ listId, members = [], fields = [], canEdit = false, loading = false, onRemove, onRestore, onChanged }) {
  const { t } = useI18n();
  const noValue = t("crm.projectLists.ui.noValue");
  const [selected, setSelected] = useState(null);
  const [filters, setFilters] = useState({ q: "", stepStatus: "", stepPosition: "", due: "", doneBy: "" });

  const stepPositionOptions = useMemo(() => {
    const seen = new Map();
    for (const m of members) {
      for (const s of m.steps || []) {
        const pos = Number(s.position);
        if (pos && !seen.has(pos)) seen.set(pos, s.title);
      }
    }
    return [{ value: "", label: t("crm.projectLists.steps.filters.allSteps") }, ...[...seen.entries()].sort((a,b)=>a[0]-b[0]).map(([pos, title]) => ({ value: String(pos), label: `${pos} · ${title}` }))];
  }, [members, t]);

  const doneByOptions = useMemo(() => {
    const seen = new Map();
    for (const m of members) {
      for (const s of m.steps || []) {
        if (s.done_by && s.done_by_name) seen.set(String(s.done_by), s.done_by_name);
      }
    }
    return [{ value: "", label: t("crm.projectLists.steps.filters.allPeople") }, ...[...seen.entries()].map(([value, label]) => ({ value, label }))];
  }, [members, t]);

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    // Dates are compared as "YYYY-MM-DD" strings in the reader's timezone.
    const now = new Date();
    const today = toDateInputValue(now);
    const weekEnd = toDateInputValue(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (6 - ((now.getDay() + 6) % 7))));
    return members.filter((m) => {
      if (q) {
        const hay = [m.contact_name, m.contact_email, m.contact_phone, m.organisation, m.job_title, m.last_response].filter(Boolean).join(" ").toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.stepStatus) {
        const cur = m.current_step?.status || "none";
        if (filters.stepStatus === "none") { if (m.current_step) return false; }
        else if (cur !== filters.stepStatus) return false;
      }
      if (filters.stepPosition && String(m.current_step?.position || "") !== filters.stepPosition) return false;
      if (filters.doneBy && !(m.steps || []).some((s) => String(s.done_by || "") === filters.doneBy)) return false;
      if (filters.due === "overdue" && !(m.next_action_at && m.next_action_at < today)) return false;
      if (filters.due === "this_week" && !(m.next_action_at && m.next_action_at >= today && m.next_action_at <= weekEnd)) return false;
      return true;
    });
  }, [members, filters]);

  const rows = filtered.map((member) => {
    const values = parseJson(member.field_values, {});
    const row = { ...member, values };
    fields.forEach((field) => { row[`field:${field.id}`] = values[field.id]; });
    return row;
  });

  const columns = [
    { key: "name", label: t("crm.projectLists.member.name"), render: (_, row) => row.contact_name || noValue },
    { key: "organisation", label: t("crm.projectLists.member.organisation"), render: (_, row) => row.organisation || noValue },
    { key: "jobTitle", label: t("crm.projectLists.member.jobTitle"), render: (_, row) => row.job_title || noValue },
    {
      key: "currentStep",
      label: t("crm.projectLists.steps.currentStep"),
      render: (_, row) => row.current_step ? `${row.current_step.position} · ${row.current_step.title}` : noValue,
    },
    {
      key: "status",
      label: t("crm.projectLists.steps.statusLabel"),
      render: (_, row) => row.current_step
        ? <AppStatusBadge status={row.current_step.status} label={t(`crm.projectLists.steps.status.${row.current_step.status}`)} />
        : <span style={{ color: "var(--text-secondary)" }}>{noValue}</span>,
    },
    {
      key: "lastResponse",
      label: t("crm.projectLists.steps.lastResponse"),
      render: (_, row) => row.last_response ? <span className="block max-w-[260px] truncate" title={row.last_response}>{row.last_response}</span> : noValue,
    },
    {
      key: "nextAction",
      label: t("crm.projectLists.steps.nextAction"),
      render: (_, row) => row.next_action_at
        ? <span style={{ color: isOverdue(row.next_action_at) ? "var(--danger)" : "inherit", fontWeight: isOverdue(row.next_action_at) ? 700 : 400 }}>{String(row.next_action_at).slice(0, 10)}</span>
        : noValue,
    },
    {
      key: "doneBy",
      label: t("crm.projectLists.steps.doneBy"),
      render: (_, row) => row.last_step_done_by || noValue,
    },
    ...fields.map((field) => ({
      key: `field:${field.id}`,
      label: field.label,
      render: (value) => displayFieldValue(value, field, t),
    })),
    {
      key: "actions",
      label: t("crm.projectLists.ui.actions"),
      align: "right",
      render: (_, row) =>
        canEdit ? (
          <div className="flex flex-wrap justify-end gap-2" onClick={(e) => e.stopPropagation()}>
            {row.status === "archived" ? (
              <AppButton variant="ghost" size="sm" icon={RotateCcw} aria-label={t("crm.projectLists.ui.restore")} title={t("crm.projectLists.ui.restore")} onClick={() => onRestore?.(row)} />
            ) : (
              <AppButton variant="ghost" size="sm" icon={Trash2} aria-label={t("crm.projectLists.ui.remove")} title={t("crm.projectLists.ui.remove")} onClick={() => onRemove?.(row)} />
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
        <AppInput placeholder={t("crm.projectLists.steps.filters.search")} value={filters.q} onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))} />
        <AppSelect value={filters.stepStatus} onChange={(e) => setFilters((f) => ({ ...f, stepStatus: e.target.value }))} options={[
          { value: "", label: t("crm.projectLists.steps.filters.allStatuses") },
          { value: "todo", label: t("crm.projectLists.steps.status.todo") },
          { value: "done", label: t("crm.projectLists.steps.status.done") },
          { value: "no_answer", label: t("crm.projectLists.steps.status.no_answer") },
          { value: "declined", label: t("crm.projectLists.steps.status.declined") },
          { value: "none", label: t("crm.projectLists.steps.filters.noStep") },
        ]} />
        <AppSelect value={filters.stepPosition} onChange={(e) => setFilters((f) => ({ ...f, stepPosition: e.target.value }))} options={stepPositionOptions} />
        <AppSelect value={filters.due} onChange={(e) => setFilters((f) => ({ ...f, due: e.target.value }))} options={[
          { value: "", label: t("crm.projectLists.steps.filters.anyDue") },
          { value: "overdue", label: t("crm.projectLists.steps.filters.overdue") },
          { value: "this_week", label: t("crm.projectLists.steps.filters.thisWeek") },
        ]} />
        <AppSelect value={filters.doneBy} onChange={(e) => setFilters((f) => ({ ...f, doneBy: e.target.value }))} options={doneByOptions} />
      </div>
      <AppTable
        columns={columns}
        data={rows}
        loading={loading}
        emptyMessage={t("crm.projectLists.ui.noMembers")}
        onRowClick={(row) => setSelected(row)}
      />
      {selected && (
        <MemberStepsModal
          listId={listId}
          member={selected}
          canEdit={canEdit}
          onClose={() => setSelected(null)}
          onChanged={async () => { await onChanged?.(); }}
        />
      )}
    </div>
  );
}
