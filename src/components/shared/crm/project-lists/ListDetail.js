"use client";

import { useState } from "react";
import { Archive, Plus, RotateCcw, Trash2, Upload } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppEmptyState from "@/components/ui/AppEmptyState";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useApi } from "@/lib/hooks/useApi";
import { useI18n } from "@/lib/i18n";
import AddMemberModal from "./AddMemberModal";
import MemberTable from "./MemberTable";
import ImportWizard from "./import/ImportWizard";
import ImportHistory from "./import/ImportHistory";
import { pickList, pickMembers } from "./projectListOptions";
import { requestJson } from "./projectListApi";

export default function ListDetail({
  listId,
  canCreate = false,
  canEdit = false,
  canDelete = false,
  onChanged,
  onDeleted,
}) {
  const { t } = useI18n();
  const { confirm, alert } = useDialogs();
  const [memberStatus, setMemberStatus] = useState("active");
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importRefresh, setImportRefresh] = useState(0);

  const {
    data: list,
    loading: listLoading,
    error: listError,
    refresh: refreshList,
  } = useApi(`/api/crm/lists/${listId}`, {
    defaultValue: null,
    transform: pickList,
    deps: [listId],
  });
  const {
    data: members,
    loading: membersLoading,
    refresh: refreshMembers,
  } = useApi(`/api/crm/lists/${listId}/members?status=${memberStatus}`, {
    defaultValue: [],
    transform: pickMembers,
    deps: [listId, memberStatus],
  });

  const reportError = async (result) => {
    await alert({ message: t(result.error || "crm.projectLists.ui.actionError") });
  };

  const changeList = async (action, messageKey) => {
    if (!(await confirm({ message: t(messageKey), ...(action === "delete" ? { tone: "danger" } : {}) }))) return;
    const result = await requestJson(
      `/api/crm/lists/${listId}`,
      action === "delete" ? { method: "DELETE" } : { method: "PATCH", body: { action } },
    );
    if (!result.ok) {
      await reportError(result);
      return;
    }
    onChanged?.();
    if (action === "delete") onDeleted?.();
    else await refreshList();
  };

  const changeMember = async (member, action) => {
    const messageKey = action === "restore"
      ? "crm.projectLists.ui.confirmRestoreMember"
      : "crm.projectLists.ui.confirmRemove";
    if (!(await confirm({ message: t(messageKey), tone: "danger" }))) return;
    const result = await requestJson(`/api/crm/lists/${listId}/members/${member.id}`, {
      method: action === "restore" ? "PATCH" : "DELETE",
      body: action === "restore" ? { action: "restore" } : undefined,
    });
    if (!result.ok) {
      await reportError(result);
      return;
    }
    await refreshMembers();
    onChanged?.();
  };

  if (listLoading) {
    return <AppEmptyState size="sm" title={t("crm.projectLists.ui.loading")} />;
  }
  if (listError || !list) {
    return <AppEmptyState size="sm" title={t("crm.projectLists.ui.loadError")} />;
  }

  const archived = list.status === "archived";
  const steps = [...(list.steps || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-lg font-black tracking-tight" style={{ color: "var(--text-primary)" }}>
              {list.name}
            </h3>
            <AppStatusBadge
              status={archived ? "archived" : "completed"}
              label={t(archived ? "crm.projectLists.ui.archivedList" : "crm.projectLists.ui.activeList")}
            />
          </div>
          {list.description && (
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {list.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCreate && (
            <AppButton size="sm" icon={Plus} onClick={() => setAddOpen(true)}>
              {t("crm.projectLists.ui.addMember")}
            </AppButton>
          )}
          {canCreate && !archived && (
            <AppButton size="sm" variant="secondary" icon={Upload} onClick={() => setImportOpen(true)}>
              {t("crm.projectLists.import.button")}
            </AppButton>
          )}
          {canEdit && (
            <AppButton
              size="sm"
              variant="secondary"
              icon={archived ? RotateCcw : Archive}
              onClick={() =>
                changeList(archived ? "restore" : "archive", archived ? "crm.projectLists.ui.confirmRestore" : "crm.projectLists.ui.confirmArchive")
              }
            >
              {t(archived ? "crm.projectLists.ui.restore" : "crm.projectLists.ui.archive")}
            </AppButton>
          )}
          {canDelete && archived && (
            <AppButton
              size="sm"
              variant="danger"
              icon={Trash2}
              onClick={() => changeList("delete", "crm.projectLists.ui.confirmDelete")}
            >
              {t("crm.projectLists.ui.delete")}
            </AppButton>
          )}
        </div>
      </div>

      <div>
        <h4 className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
          {t("crm.projectLists.ui.stepsTitle")}
        </h4>
        {steps.length === 0 ? (
          <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            {t("crm.projectLists.ui.noSteps")}
          </p>
        ) : (
          <ol className="mt-3 space-y-2">
            {steps.map((step, index) => (
              <li
                key={step.id || index}
                className="flex flex-wrap items-baseline gap-3 rounded-[var(--radius-sm)] px-3 py-2"
                style={{ background: "var(--surface-2)", color: "var(--text-primary)" }}
              >
                <span className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--text-secondary)" }}>
                  {step.position ?? index + 1}
                </span>
                <span className="text-sm font-bold">{step.title}</span>
                <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: "var(--text-secondary)" }}>
                  {t(`crm.projectLists.form.kind.${step.kind}`)}
                </span>
                {step.description && (
                  <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                    {step.description}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-[11px] font-bold uppercase tracking-wide" style={{ color: "var(--text-primary)" }}>
            {t("crm.projectLists.ui.membersTitle")}
          </h4>
          <div className="flex gap-2">
            <AppButton
              size="sm"
              variant={memberStatus === "active" ? "primary" : "secondary"}
              onClick={() => setMemberStatus("active")}
            >
              {t("crm.projectLists.ui.activeMembers")}
            </AppButton>
            <AppButton
              size="sm"
              variant={memberStatus === "archived" ? "primary" : "secondary"}
              onClick={() => setMemberStatus("archived")}
            >
              {t("crm.projectLists.ui.archivedMembers")}
            </AppButton>
          </div>
        </div>
        <MemberTable
          listId={listId}
          members={members}
          fields={list.fields || []}
          canEdit={canEdit}
          onRemove={(member) => changeMember(member, "remove")}
          onRestore={(member) => changeMember(member, "restore")}
          loading={membersLoading}
          onChanged={async () => { await refreshMembers(); onChanged?.(); }}
        />
      </div>

      <ImportHistory listId={listId} refreshKey={importRefresh} />

      {addOpen && (
        <AddMemberModal
          listId={listId}
          fields={list.fields || []}
          onClose={() => setAddOpen(false)}
          onAdded={async () => {
            await refreshMembers();
            onChanged?.();
          }}
        />
      )}
      {importOpen && (
        <ImportWizard
          listId={listId}
          fields={list.fields || []}
          onClose={() => setImportOpen(false)}
          onDone={async () => {
            setImportRefresh((n) => n + 1);
            await refreshMembers();
            await refreshList();
            onChanged?.();
          }}
        />
      )}
    </div>
  );
}
