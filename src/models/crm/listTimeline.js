/**
 * Contact timeline rows written by project contact lists — SQL only.
 *
 * Each domain writes its own timeline rows with its own module (as programs,
 * ventures and invites do). These carry `context_module = 'crm_lists'`, which
 * the timeline reader already shows to people with `crm.view`, and the list id
 * as `context_id`.
 */
import db from "@/lib/db";

export async function insertListTimelineEvent({ cid, eventType, description, actorCid, listId, metadata }) {
  return db.execute({
    sql: `INSERT INTO contact_timeline (contact_cid, event_type, description, context_module, context_id, actor_id, metadata)
            VALUES (?, ?, ?, 'crm_lists', ?, ?, ?::jsonb) RETURNING id, created_at`,
    args: [cid, eventType, description, listId == null ? null : String(listId), actorCid ?? null, JSON.stringify(metadata || {})],
  });
}

export default { insertListTimelineEvent };
