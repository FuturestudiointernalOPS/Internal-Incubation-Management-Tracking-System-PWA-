/**
 * Tasks — assignment action use cases (SERVICE layer).
 *
 * The domain work behind POST /api/tasks/assignment-action: the assigned person
 * accepting, declining or completing their assignment.
 *
 * The CONTROLLER authenticates and validates the action name; everything below
 * is the rule set:
 *
 *   - only the person the task is assigned to may act on it;
 *   - accepted            → task stays assigned, status becomes in_progress;
 *   - declined            → assignment cleared, status back to pending, and the
 *                           original assigner is notified;
 *   - completed_assignment → task completed, and its carried-over ancestors too.
 *
 * Layer (see docs/LAYER_SPLIT.md): decisions and orchestration, no SQL, no HTTP.
 * It reads and writes through `@/models/**` (the audit trail through the infra
 * logger, an allowed dependency of the service layer).
 */

import { getTaskById } from "@/models/tasks";
import { logAuditEvent } from "@/services/tasks/auditLog";
import { cleanDeclineReason, notifyTaskDeclined } from "./declineNotice";
import { declineAssignment, getLatestAcceptedAssignment } from "@/models/taskAssignments";
import { logTaskEvent, ACTION_TYPES } from "@/models/taskAudit";
import { completeCarryoverAncestors } from "@/models/taskCarryover";
import {
  markTaskAccepted,
  markTaskDeclined,
  getTaskAssignerFromLog,
  markTaskCompleted,
} from "@/models/taskAssignments";

/**
 * Apply the assigned person's decision to a task.
 *
 * @returns {Promise<{status: number, error?: string, body?: Object}>}
 */
export async function applyAssignmentAction({
  taskId,
  userId,
  userName,
  action,
  reason,
  sessionCid,
}) {
  const task = await getTaskById(taskId);

  if (!task) {
    return { status: 404, error: "Task not found" };
  }

  // Only the assigned person may act.
  if (String(task.assigned_to) !== String(sessionCid)) {
    return {
      status: 403,
      error: "errors.notAssignee",
    };
  }

  if (action === "accepted") {
    await markTaskAccepted(taskId);

    await logAuditEvent({
      entity_type: "task",
      entity_id: parseInt(taskId),
      user_id: userId,
      user_name: userName || "",
      action: "assignment_accepted",
      details: `Assignment accepted for task "${task.title}"`,
      metadata: { title: task.title, task_id: taskId },
    });

    await logTaskEvent({
      task_id: parseInt(taskId),
      project_id: task.project_id,
      actor_id: userId,
      target_user_id: userId,
      action_type: ACTION_TYPES.TASK_ACCEPTED,
      previous_state: { status: task.status, assigned_to: task.assigned_to },
      new_state: { status: "in_progress", assigned_to: userId },
      description: `Task "${task.title}" accepted by ${userName || userId}`,
    });

    return {
      status: 200,
      body: {
        success: true,
        action: "accepted",
        message: "Task accepted and moved to in_progress",
      },
    };
  }

  if (action === "declined") {
    // Handing a task back needs a reason: the assigner is told why.
    const declineReason = cleanDeclineReason(reason);
    if (!declineReason) {
      return { status: 400, error: "errors.declineReasonRequired" };
    }

    await markTaskDeclined(taskId);

    await logAuditEvent({
      entity_type: "task",
      entity_id: parseInt(taskId),
      user_id: userId,
      user_name: userName || "",
      action: "assignment_declined",
      details: `Assignment declined for task "${task.title}": ${declineReason}`,
      metadata: { title: task.title, task_id: taskId, reason: declineReason },
    });

    await logTaskEvent({
      task_id: parseInt(taskId),
      project_id: task.project_id,
      actor_id: userId,
      target_user_id: userId,
      action_type: ACTION_TYPES.TASK_UPDATED,
      previous_state: { status: task.status, assigned_to: task.assigned_to },
      new_state: { status: "pending", assigned_to: null },
      description: `Task "${task.title}" declined by ${userName || userId}: ${declineReason}`,
    });

    // Who gave the task: the accepted assignment (closed as declined, so it can
    // be reassigned from the notice), else the assignment log.
    try {
      let assignerId = null;
      let assignmentId = null;
      const accepted = (await getLatestAcceptedAssignment(taskId, userId)).rows?.[0];
      if (accepted) {
        assignerId = accepted.assigner_id;
        assignmentId = accepted.id;
        await declineAssignment(accepted.id);
      } else {
        const assignerLog = await getTaskAssignerFromLog(taskId);
        assignerId = assignerLog.rows?.[0]?.actor_id || null;
      }
      await notifyTaskDeclined({
        recipientId: assignerId,
        actor: userName || userId,
        taskTitle: task.title,
        reason: declineReason,
        assignmentId,
        taskId,
      });
    } catch (notifErr) {
      console.error("Decline notification failed:", notifErr.message);
    }

    return {
      status: 200,
      body: {
        success: true,
        action: "declined",
        message: "Task declined and assignment cleared",
      },
    };
  }

  if (action === "completed_assignment") {
    await markTaskCompleted(taskId);

    // Completing a cloned task also completes its carried-over ancestors.
    await completeCarryoverAncestors(taskId);

    await logAuditEvent({
      entity_type: "task",
      entity_id: parseInt(taskId),
      user_id: userId,
      user_name: userName || "",
      action: "completed",
      details: `Assigned task "${task.title}" completed`,
      metadata: { title: task.title, task_id: taskId },
    });

    await logTaskEvent({
      task_id: parseInt(taskId),
      project_id: task.project_id,
      actor_id: userId,
      target_user_id: userId,
      action_type: ACTION_TYPES.TASK_COMPLETED,
      previous_state: { status: task.status, assigned_to: task.assigned_to },
      new_state: { status: "completed", assigned_to: userId },
      description: `Assigned task "${task.title}" completed by ${userName || userId}`,
    });

    return {
      status: 200,
      body: { success: true, action: "completed", message: "Task marked as completed" },
    };
  }

  return { status: 400, error: "Invalid action" };
}
