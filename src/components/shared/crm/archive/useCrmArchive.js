"use client";

/**
 * ARCHIVE BEFORE DELETE for a CRM list screen (organisations, segments,
 * automations…): the "Active / Archived" switch and the three actions, against
 * the record type's `[id]` route (POST { action } and DELETE).
 *
 *   const archive = useCrmArchive({ endpoint: "/api/crm/segments", reload: load });
 *   fetch(archive.listUrl)  // the active list, or ?archived=1
 *
 * Refusals (409: not archived, or the record still has history) are shown
 * with their translated message. Confirmations go through useDialogs().
 */
import { useState } from "react";
import { useDialogs } from "@/components/ui/DialogProvider";
import { useI18n } from "@/lib/i18n";

export function useCrmArchive({ endpoint, reload }) {
  const { t } = useI18n();
  const { confirm, alert } = useDialogs();
  const [showArchived, setShowArchived] = useState(false);

  async function send(url, init) {
    try {
      const response = await fetch(url, init);
      const data = await response.json();
      if (data.success) {
        await reload?.();
        return true;
      }
      await alert({ message: t(data.error || "errors.somethingWrong") });
    } catch {
      await alert({ message: t("errors.somethingWrong") });
    }
    return false;
  }

  const lifecycle = (row, action) => send(`${endpoint}/${row.id}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }),
  });

  async function archive(row) {
    if (!(await confirm({ message: t("crm.archive.confirmArchive"), hint: row.name ?? row.title }))) return false;
    return lifecycle(row, "archive");
  }

  async function remove(row) {
    if (!(await confirm({ message: t("crm.archive.confirmDelete"), hint: row.name ?? row.title, tone: "danger" }))) return false;
    return send(`${endpoint}/${row.id}`, { method: "DELETE" });
  }

  return {
    showArchived,
    setShowArchived,
    listUrl: showArchived ? `${endpoint}?archived=1` : endpoint,
    archive,
    restore: (row) => lifecycle(row, "restore"),
    remove,
  };
}
