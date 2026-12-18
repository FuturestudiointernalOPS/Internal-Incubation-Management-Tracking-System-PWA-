"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Filter, Plus, Pencil, Users } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppModal from "@/components/ui/AppModal";
import AppInput from "@/components/ui/AppInput";
import AppSelect from "@/components/ui/AppSelect";
import AppTextarea from "@/components/ui/AppTextarea";
import AppEmptyState from "@/components/ui/AppEmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useI18n } from "@/lib/i18n";
import { formatDate } from "@/lib/constants";
import { useCrmArchive } from "@/components/shared/crm/archive/useCrmArchive";
import { CrmArchivedToggle, CrmArchiveActions } from "@/components/shared/crm/archive/CrmArchiveControls";
import { useCrmCapabilities } from "@/components/shared/crm/useCrmCapabilities";
import CrmConditionBuilder, { cleanConditions } from "@/components/shared/crm/CrmConditionBuilder";
import { CrmSegmentMembersModal } from "@/components/shared/crm/CrmRecordListModal";

export const dynamic = "force-dynamic";

const ENTITY_LABEL_KEYS = {
  lead: "crm.intelligence.common.lead",
  opportunity: "crm.intelligence.common.opportunity",
  person: "crm.people.savedView",
};

export default function CrmSegmentsPage() {
  const { t } = useI18n();
  const { alert } = useDialogs();
  const { can } = useCrmCapabilities();
  const archive = useCrmArchive({ endpoint: "/api/crm/segments", reload: () => load() });

  const [segments, setSegments] = useState([]);
  const [loading, setLoading]   = useState(true);
  
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing]     = useState(null);
  const [saving, setSaving]       = useState(false);
  
  const [form, setForm] = useState({ name: "", description: "", entity_type: "lead", conditions: [] });
  const [viewing, setViewing] = useState(null); // the segment whose records are shown

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(archive.listUrl);
      const data = await res.json();
      if (data.success) setSegments(data.segments);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [archive.listUrl]);

  useEffect(() => { load(); }, [load]);

  function openCreate() {
    setEditing(null);
    setForm({ name: "", description: "", entity_type: "lead", conditions: [] });
    setShowModal(true);
  }

  function openEdit(seg) {
    setEditing(seg);
    setForm({
      name: seg.name,
      description: seg.description || "",
      entity_type: seg.entity_type,
      conditions: Array.isArray(seg.conditions) ? seg.conditions : [],
    });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.name.trim()) {
      await alert({ message: t("crm.intelligence.segments.nameRequired") });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/crm/segments/${editing.id}` : "/api/crm/segments", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, conditions: cleanConditions(form.conditions, form.entity_type) })
      });
      const data = await res.json();
      if (data.success) {
        setShowModal(false);
        await load();
      } else {
        await alert({ message: t(data.error || "errors.somethingWrong") });
      }
    } catch {
      await alert({ message: t("errors.somethingWrong") });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black uppercase tracking-tighter text-[var(--text-primary)]">
            {t("crm.intelligence.segments.title")}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            {t("crm.intelligence.segments.subtitle")}
          </p>
        </div>
        {can("create") && (
          <AppButton icon={Plus} onClick={openCreate}>
            {t("crm.intelligence.segments.createSegment")}
          </AppButton>
        )}
      </div>

      <CrmArchivedToggle showArchived={archive.showArchived} onChange={archive.setShowArchived} />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : segments.length === 0 ? (
        <AppEmptyState
          icon={Filter}
          title={t("crm.intelligence.segments.noSegments")}
          description={t("crm.intelligence.segments.noSegmentsHint")}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {segments.map(seg => (
            <div key={seg.id} className="bg-[var(--surface-2)] border border-[var(--border-primary)] rounded-xl p-5 flex flex-col h-full">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2 text-[var(--brand-orange)]">
                  <Filter className="w-4 h-4" />
                  <span className="text-xs font-semibold uppercase tracking-wide">{t(ENTITY_LABEL_KEYS[seg.entity_type] ?? seg.entity_type)}</span>
                </div>
                <div className="flex items-center gap-1">
                  {can("edit") && !archive.showArchived && (
                    <button onClick={() => openEdit(seg)} aria-label={t("common.edit")} className="p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-3)] rounded">
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <CrmArchiveActions row={seg} archived={archive.showArchived} canArchive={can("edit")} canDelete={can("delete")} archive={archive} />
                </div>
              </div>
              <h3 className="font-semibold text-[var(--text-primary)] mb-1">{seg.name}</h3>
              <p className="text-sm text-[var(--text-secondary)] flex-1 line-clamp-2">
                {seg.description || t("crm.intelligence.common.noDescription")}
              </p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-secondary)]">
                  {t("crm.intelligence.conditions.count", { count: Array.isArray(seg.conditions) ? seg.conditions.length : 0 })}
                </span>
                <AppButton size="sm" variant="secondary" icon={Users} onClick={() => setViewing(seg)}>
                  {t("crm.intelligence.segments.viewRecords")}
                </AppButton>
              </div>
              <div className="mt-4 pt-4 border-t border-[var(--border-primary)] flex items-center justify-between text-xs text-[var(--text-secondary)]">
                <span>{t("crm.intelligence.common.by", { name: seg.created_by_name || t("crm.intelligence.common.system") })}</span>
                <span>{formatDate(new Date(seg.created_at))}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <AppModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editing ? t("crm.intelligence.segments.editSegment") : t("crm.intelligence.segments.newSegment")}
        size="lg"
      >
        <div className="space-y-4">
          <AppInput
            label={t("crm.intelligence.segments.name")}
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          />
          <AppTextarea
            label={t("crm.intelligence.segments.description")}
            value={form.description}
            onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            rows={2}
          />
          {!editing && (
            <AppSelect
              label={t("crm.intelligence.segments.entityType")}
              value={form.entity_type}
              onChange={e => setForm(f => ({ ...f, entity_type: e.target.value, conditions: [] }))}
              options={[
                { value: "lead", label: t("crm.intelligence.common.lead") },
                { value: "opportunity", label: t("crm.intelligence.common.opportunity") },
                { value: "person", label: t("crm.people.savedView") }
              ]}
            />
          )}
          <CrmConditionBuilder
            entityType={form.entity_type}
            conditions={form.conditions}
            onChange={conditions => setForm(f => ({ ...f, conditions }))}
          />
          <div className="flex justify-end gap-3 pt-2">
            <AppButton variant="ghost" onClick={() => setShowModal(false)} disabled={saving}>{t("common.cancel")}</AppButton>
            <AppButton onClick={handleSave} loading={saving}>
              {t("common.save")}
            </AppButton>
          </div>
        </div>
      </AppModal>

      {viewing && <CrmSegmentMembersModal segment={viewing} onClose={() => setViewing(null)} />}
    </div>
  );
}
