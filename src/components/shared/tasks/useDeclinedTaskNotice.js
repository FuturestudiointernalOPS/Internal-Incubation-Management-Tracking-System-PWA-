"use client";

import { useState } from "react";
import ReassignTaskDialog from "@/components/shared/tasks/ReassignTaskDialog";
import { notify } from "@/components/shared/notify";

/** A notification's params as an object (stored as JSON). */
export function noticeParams(notification) {
  const raw = notification?.params;
  if (raw && typeof raw === "object") return raw;
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * A task this person assigned was declined: the latest unread notice is shown as
 * a banner (who declined, why, and Reassign) until it is reassigned or dismissed.
 * The shell owns the notification list; this hook only reads it and marks the
 * notice read, and hands back the banner props and the reassign dialog.
 */
export function useDeclinedTaskNotice({ notifications, setNotifications, fetchNotifications, t }) {
  const [reassignFrom, setReassignFrom] = useState(null);
  const declinedNotice =
    (notifications || []).find(
      (notification) => notification.type === "task_assignment_declined" && !notification.is_read,
    ) || null;

  const markNoticeRead = async (notice) => {
    if (!notice) return;
    setNotifications((previous) =>
      previous.map((entry) => (entry.id === notice.id ? { ...entry, is_read: 1 } : entry)),
    );
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: notice.id, action: "read" }),
      });
      fetchNotifications({ force: true });
    } catch (_) {}
  };

  const bannerProps = {
    declinedNotice,
    onReassignDeclined: noticeParams(declinedNotice).assignment_id ? () => setReassignFrom(declinedNotice) : null,
    onDismissDeclined: () => markNoticeRead(declinedNotice),
  };

  const reassignDialog = reassignFrom ? (
    <ReassignTaskDialog
      params={noticeParams(reassignFrom)}
      onClose={() => setReassignFrom(null)}
      onDone={({ name }) => {
        const notice = reassignFrom;
        setReassignFrom(null);
        notify("success", t("common.reassignTask.done", { name }));
        markNoticeRead(notice);
      }}
    />
  ) : null;

  return { bannerProps, reassignDialog };
}
