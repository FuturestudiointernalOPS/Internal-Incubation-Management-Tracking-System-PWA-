/**
 * CRM project lists model — data access for project-scoped contact lists.
 * SQL only; no decisions, no HTTP.
 */
import db from "@/lib/db";
import { ensureCrmProjectListsSchema } from "./projectListsSchema";

export async function listProjectLists(projectId) {
  await ensureCrmProjectListsSchema();
  return db.execute({
    sql: `SELECT l.*,
            (SELECT COUNT(*) FROM crm_list_members m WHERE m.list_id = l.id) AS member_count
          FROM crm_project_lists l
          WHERE l.project_id = ?
          ORDER BY l.created_at DESC`,
    args: [projectId],
  });
}

export async function getProjectListById(listId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT * FROM crm_project_lists WHERE id = ?",
    args: [listId],
  });
  return result.rows?.[0] ?? null;
}

export async function getProjectListWithDetails(listId) {
  await ensureCrmProjectListsSchema();
  const list = await getProjectListById(listId);
  if (!list) return null;
  const stepsResult = await db.execute({
    sql: "SELECT * FROM crm_list_step_templates WHERE list_id = ? ORDER BY position ASC",
    args: [listId],
  });
  const fieldsResult = await db.execute({
    sql: "SELECT * FROM crm_list_fields WHERE list_id = ? ORDER BY position ASC, label ASC",
    args: [listId],
  });
  return {
    ...list,
    steps: stepsResult.rows || [],
    fields: fieldsResult.rows || [],
  };
}

export async function insertProjectList({ projectId, name, description, createdBy }) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `INSERT INTO crm_project_lists (project_id, name, description, created_by)
          VALUES (?, ?, ?, ?)
          RETURNING *`,
    args: [projectId, name, description ?? null, createdBy ?? null],
  });
  return result.rows?.[0] ?? null;
}

export async function insertProjectListSteps(listId, steps) {
  await ensureCrmProjectListsSchema();
  for (let i = 0; i < steps.length; i += 1) {
    const step = steps[i];
    await db.execute({
      sql: `INSERT INTO crm_list_step_templates (list_id, position, title, description, kind)
            VALUES (?, ?, ?, ?, ?)`,
      args: [listId, i + 1, step.title, step.description ?? null, step.kind ?? "contact"],
    });
  }
}

export async function insertProjectListFields(listId, fields) {
  await ensureCrmProjectListsSchema();
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i];
    await db.execute({
      sql: `INSERT INTO crm_list_fields (list_id, label, type, options, position)
            VALUES (?, ?, ?, ?, ?)`,
      args: [
        listId,
        field.label,
        field.type,
        JSON.stringify(Array.isArray(field.options) ? field.options : []),
        i + 1,
      ],
    });
  }
}

export async function updateProjectList(listId, { name, description }) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: `UPDATE crm_project_lists
          SET name = COALESCE(?, name),
              description = COALESCE(?, description),
              updated_at = NOW()
          WHERE id = ?
          RETURNING *`,
    args: [name ?? null, description ?? null, listId],
  });
  return result.rows?.[0] ?? null;
}

export async function setProjectListStatus(listId, status, actorCid) {
  await ensureCrmProjectListsSchema();
  const archived = status === "archived";
  const result = await db.execute({
    sql: `UPDATE crm_project_lists
          SET status = ?,
              archived_at = CASE WHEN ?::boolean THEN NOW() ELSE NULL END,
              archived_by = CASE WHEN ?::boolean THEN ? ELSE NULL END,
              updated_at = NOW()
          WHERE id = ?
          RETURNING *`,
    args: [status, archived, archived, actorCid ?? null, listId],
  });
  return result.rows?.[0] ?? null;
}

export async function deleteProjectList(listId) {
  await ensureCrmProjectListsSchema();
  await db.execute({ sql: "DELETE FROM crm_project_lists WHERE id = ?", args: [listId] });
}

export async function countProjectListMembers(listId) {
  await ensureCrmProjectListsSchema();
  const result = await db.execute({
    sql: "SELECT COUNT(*) AS count FROM crm_list_members WHERE list_id = ?",
    args: [listId],
  });
  return Number(result.rows?.[0]?.count ?? 0);
}
