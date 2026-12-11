"use client";

import { useCallback, useState } from "react";
import { cacheGet, cacheSet } from "@/lib/hooks/useApi";
import { useDialogs } from "@/components/ui/DialogProvider";
import { askDeclineReason } from "@/components/shared/tasks/askDeclineReason";

export function useAdminActions({ tasks, assignments, fetchWidgetData, t, lang, router }) {
  const { prompt: dialogPrompt } = useDialogs();
  const [processingId, setProcessingId] = useState(null);
  const [resolvingBlocker, setResolvingBlocker] = useState(null);

  const handleResolveBlocker = useCallback(async (blockerId) => {
    setResolvingBlocker(blockerId);
    try {
      await fetch("/api/blockers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: blockerId,
          status: "resolved",
          resolved_by: "sa",
        }),
      });
      fetchWidgetData();
    } catch (error) {
      console.error(error);
    } finally {
      setResolvingBlocker(null);
    }
  }, [fetchWidgetData]);

  const handleAssignmentAction = useCallback(async (task, action) => {
    // Declining asks for the (required) reason; cancelling changes nothing.
    let reason;
    if (action === "declined") {
      reason = await askDeclineReason(dialogPrompt, t);
      if (!reason) return;
    }
    setProcessingId(task.id);
    try {
      await fetch("/api/tasks/assignment-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task_id: task.id,
          user_id:
            JSON.parse(
              localStorage.getItem("user") || "{}",
            ).cid || "sa",
          action,
          reason,
        }),
      });
      fetchWidgetData();
    } finally {
      setProcessingId(null);
    }
  }, [fetchWidgetData, dialogPrompt, t]);

  const handlePrevMonth = useCallback((calYear, calMonth, setCalYear, setCalMonth) => {
    if (calMonth === 0) {
      setCalMonth(11);
      setCalYear(calYear - 1);
    } else setCalMonth(calMonth - 1);
  }, []);

  const handleNextMonth = useCallback((calYear, calMonth, setCalYear, setCalMonth) => {
    if (calMonth === 11) {
      setCalMonth(0);
      setCalYear(calYear + 1);
    } else setCalMonth(calMonth + 1);
  }, []);

  return {
    processingId,
    setProcessingId,
    handleAssignmentAction,
    handlePrevMonth,
    handleNextMonth,
  };
}