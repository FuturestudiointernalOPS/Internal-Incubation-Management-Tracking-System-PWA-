/**
 * Readable labels for `contact_timeline` events — one vocabulary for every
 * screen that shows a person's history (the full record, the timeline page,
 * the person pop-up's Journey).
 *
 * A known `event_type` reads `crm.timeline.events.<type>`; an unknown one is
 * humanized ("list_step_done" → "List step done"), so the raw code never shows.
 * The `crm_lists` types are the ones the project contact lists write (steps,
 * responses, meeting notes); a list event of a type added later still gets the
 * humanized label.
 */
import { formatLabel } from "@/lib/constants";

export const CRM_LISTS_EVENT_TYPES = [
  "list_member_added",
  "list_member_removed",
  "list_step_added",
  "list_step_updated",
  "list_step_done",
  "list_step_response",
  "list_meeting_note",
  "list_note_added",
];

export const LABELLED_EVENT_TYPES = [
  ...CRM_LISTS_EVENT_TYPES,
  "person_added", "note_added", "meeting_held", "document_attached",
  "invitation_sent", "invitation_opened", "invitation_activated", "invitation_resent",
  "account_activated", "activation_sent", "activation_email_sent", "activation_email_failed",
  "form_submitted", "application_submitted", "application_approved",
  "facilitator_assigned", "facilitator_role_changed", "facilitator_removed",
  "venture_updated",
  "lead_created", "lead_status_changed", "lead_assigned",
  "opportunity_created", "opportunity_stage_changed", "opportunity_assigned",
  "next_action_set", "status_change", "stage_change",
];

/** The translation key of an event type, or null when it has none. */
export function timelineEventLabelKey(eventType) {
  return LABELLED_EVENT_TYPES.includes(eventType) ? `crm.timeline.events.${eventType}` : null;
}

/** The label to show for one timeline event. */
export function timelineEventLabel(event, t) {
  const key = timelineEventLabelKey(event?.event_type);
  if (key) return t(key);
  if (event?.event_type) return formatLabel(event.event_type);
  return event?.description || "";
}
