"use client";

import { Archive } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import { useI18n } from "@/lib/i18n";

export default function ListPicker({ lists = [], selectedId, onSelect, showArchived, onToggleArchived }) {
  const { t } = useI18n();
  const visible = showArchived ? lists : lists.filter((list) => list.status !== "archived");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
          {t("crm.projectLists.ui.selectList")}
        </span>
        <AppButton
          size="sm"
          variant="ghost"
          icon={Archive}
          aria-pressed={showArchived}
          onClick={onToggleArchived}
        >
          {t(showArchived ? "crm.projectLists.ui.hideArchived" : "crm.projectLists.ui.showArchived")}
        </AppButton>
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {visible.map((list) => {
          const selected = String(list.id) === String(selectedId);
          return (
            <button
              key={list.id}
              type="button"
              onClick={() => onSelect(String(list.id))}
              aria-pressed={selected}
              className="stf-card w-full p-4 text-left"
              style={{ borderColor: selected ? "var(--brand-orange)" : undefined }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                  {list.name}
                </span>
                <AppStatusBadge
                  status={list.status === "archived" ? "archived" : "completed"}
                  label={t(list.status === "archived" ? "crm.projectLists.ui.archivedList" : "crm.projectLists.ui.activeList")}
                />
              </div>
              {list.description && (
                <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
                  {list.description}
                </p>
              )}
              <span className="mt-3 block text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                {t("crm.projectLists.ui.membersCount", { count: Number(list.member_count ?? 0) })}
              </span>
            </button>
          );
        })}
      </div>
      {visible.length === 0 && (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {t("crm.projectLists.ui.noLists")}
        </p>
      )}
    </div>
  );
}
