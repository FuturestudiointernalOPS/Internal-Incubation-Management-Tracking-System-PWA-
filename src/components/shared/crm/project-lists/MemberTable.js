"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import AppButton from "@/components/ui/AppButton";
import AppTable from "@/components/ui/AppTable";
import { useI18n } from "@/lib/i18n";
import { displayFieldValue, parseJson } from "./projectListApi";

export default function MemberTable({ members = [], fields = [], canEdit = false, loading = false, onRemove, onRestore }) {
  const { t } = useI18n();
  const noValue = t("crm.projectLists.ui.noValue");

  const rows = members.map((member) => {
    const values = parseJson(member.field_values, {});
    const row = {
      id: member.id,
      name: member.contact_name,
      email: member.contact_email,
      phone: member.contact_phone,
      organisation: member.organisation,
      jobTitle: member.job_title,
      description: member.description,
      addedVia: member.added_via,
      status: member.status,
    };
    fields.forEach((field) => {
      row[`field:${field.id}`] = values[field.id];
    });
    return row;
  });

  const columns = [
    { key: "name", label: t("crm.projectLists.member.name"), render: (value) => value || noValue },
    { key: "email", label: t("crm.projectLists.member.email"), render: (value) => value || noValue },
    { key: "phone", label: t("crm.projectLists.member.phone"), render: (value) => value || noValue },
    { key: "organisation", label: t("crm.projectLists.member.organisation"), render: (value) => value || noValue },
    { key: "jobTitle", label: t("crm.projectLists.member.jobTitle"), render: (value) => value || noValue },
    { key: "description", label: t("crm.projectLists.member.description"), render: (value) => value || noValue },
    ...fields.map((field) => ({
      key: `field:${field.id}`,
      label: field.label,
      render: (value) => displayFieldValue(value, field, t),
    })),
    {
      key: "addedVia",
      label: t("crm.projectLists.ui.addedViaLabel"),
      render: (value) => t(`crm.projectLists.ui.addedVia.${value || "manual"}`),
    },
    {
      key: "actions",
      label: t("crm.projectLists.ui.actions"),
      align: "right",
      render: (_, row) =>
        canEdit ? (
          <div className="flex flex-wrap justify-end gap-2">
            {row.status === "archived" ? (
              <AppButton
                variant="ghost"
                size="sm"
                icon={RotateCcw}
                aria-label={t("crm.projectLists.ui.restore")}
                title={t("crm.projectLists.ui.restore")}
                onClick={() => onRestore?.(row)}
              />
            ) : (
              <AppButton
                variant="ghost"
                size="sm"
                icon={Trash2}
                aria-label={t("crm.projectLists.ui.remove")}
                title={t("crm.projectLists.ui.remove")}
                onClick={() => onRemove?.(row)}
              />
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <AppTable
      columns={columns}
      data={rows}
      loading={loading}
      emptyMessage={t("crm.projectLists.ui.noMembers")}
    />
  );
}
