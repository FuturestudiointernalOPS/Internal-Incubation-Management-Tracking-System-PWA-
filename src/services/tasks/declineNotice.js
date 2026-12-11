/**
 * Tasks service — declining an assignment: the mandatory reason and the notice
 * sent to the person who assigned the task.
 *
 * Shared by the two decline paths (a pending assignment refused from the
 * banner or the bell, and an accepted task handed back from a dashboard).
 * Decisions only — writes go through `@/models/taskAssignments`.
 */

import {
  createTaskDeclinedNotice,
  createAssignmentDeclinedNotification,
} from "@/models/taskAssignments";

/** A reason longer than this is cut: it is a short explanation, not a report. */
export const MAX_DECLINE_REASON = 500;

/** The reason, trimmed and bounded, or null when nothing usable was given. */
export function cleanDeclineReason(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  return text.slice(0, MAX_DECLINE_REASON);
}

/**
 * Tell the assigner their task was declined, with the reason and what is
 * needed to reassign it (the assignment and task ids). Never fails the
 * decline: if the translatable notice cannot be written, a plain one is.
 */
export async function notifyTaskDeclined({
  recipientId,
  actor,
  taskTitle,
  reason,
  assignmentId,
  taskId,
}) {
  if (!recipientId) return;
  const title = "Task declined";
  const message = `${actor} declined the task "${taskTitle}". Reason: ${reason}`;
  try {
    await createTaskDeclinedNotice({
      recipientId,
      title,
      message,
      taskId,
      params: {
        actor,
        task: taskTitle,
        reason,
        assignment_id: assignmentId ?? null,
        task_id: taskId ?? null,
      },
    });
  } catch (error) {
    console.error("Declined-task notice failed, sending a plain one:", error.message);
    try {
      await createAssignmentDeclinedNotification(recipientId, title, message, "task_assignment");
    } catch {
      /* the decline itself is already recorded */
    }
  }
}
