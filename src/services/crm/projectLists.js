/**
 * CRM project lists service — decisions for list lifecycle (no SQL, no HTTP).
 */
import { writeAuditLog } from "@/models/auditLog";
import {
  getProjectListById,
  getProjectListWithDetails,
  insertProjectList,
  insertProjectListSteps,
  insertProjectListFields,
  updateProjectList,
  setProjectListStatus,
  deleteProjectList,
  countProjectListMembers,
} from "@/models/crm/projectLists";

const STEP_KINDS = new Set(["contact", "meeting", "follow_up", "other"]);
const FIELD_TYPES = new Set(["text", "choice", "date", "yesno"]);

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

export async function createProjectList({ projectId, name, description, steps = [], fields = [], actor }) {
  const cleanName = cleanText(name);
  if (!cleanName) {
    return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
  }

  const normalizedSteps = [];
  for (const step of Array.isArray(steps) ? steps : []) {
    const title = cleanText(step?.title);
    if (!title) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.stepTitleRequired" };
    }
    const kind = cleanText(step?.kind) || "contact";
    if (!STEP_KINDS.has(kind)) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.stepKindInvalid" };
    }
    normalizedSteps.push({
      title,
      kind,
      description: cleanText(step?.description) || null,
    });
  }

  const normalizedFields = [];
  for (const field of Array.isArray(fields) ? fields : []) {
    const label = cleanText(field?.label);
    if (!label) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.fieldLabelRequired" };
    }
    const type = cleanText(field?.type);
    if (!FIELD_TYPES.has(type)) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.fieldTypeInvalid" };
    }
    const options = Array.isArray(field?.options)
      ? field.options.map((o) => cleanText(o)).filter(Boolean)
      : [];
    if (type === "choice" && options.length < 1) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.fieldOptionsRequired" };
    }
    normalizedFields.push({ label, type, options });
  }

  const list = await insertProjectList({
    projectId,
    name: cleanName,
    description: cleanText(description) || null,
    createdBy: actor?.cid ?? null,
  });
  if (!list) {
    return { ok: false, status: 500, error: "crm.projectLists.errors.createFailed" };
  }

  if (normalizedSteps.length > 0) {
    await insertProjectListSteps(list.id, normalizedSteps);
  }
  if (normalizedFields.length > 0) {
    await insertProjectListFields(list.id, normalizedFields);
  }

  const full = await getProjectListWithDetails(list.id);
  return { ok: true, status: 201, list: full };
}

export async function archiveProjectList({ listId, actor }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  if (list.status === "archived") {
    return { ok: true, status: 200, list };
  }
  const updated = await setProjectListStatus(listId, "archived", actor?.cid ?? null);
  await writeAuditLog({
    entityType: "crm_project_list",
    entityId: String(listId),
    action: "archive",
    userId: actor?.cid ?? "",
    userName: actor?.name ?? "",
    details: list.name,
  });
  return { ok: true, status: 200, list: updated };
}

export async function restoreProjectList({ listId, actor }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  if (list.status === "active") {
    return { ok: true, status: 200, list };
  }
  const updated = await setProjectListStatus(listId, "active", actor?.cid ?? null);
  await writeAuditLog({
    entityType: "crm_project_list",
    entityId: String(listId),
    action: "restore",
    userId: actor?.cid ?? "",
    userName: actor?.name ?? "",
    details: list.name,
  });
  return { ok: true, status: 200, list: updated };
}

export async function deleteProjectListById({ listId, actor }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  if (list.status === "active") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.listActive" };
  }
  const memberCount = await countProjectListMembers(listId);
  if (memberCount > 0) {
    return { ok: false, status: 409, error: "crm.projectLists.errors.listHasPeople" };
  }
  await deleteProjectList(listId);
  await writeAuditLog({
    entityType: "crm_project_list",
    entityId: String(listId),
    action: "delete",
    userId: actor?.cid ?? "",
    userName: actor?.name ?? "",
    details: list.name,
  });
  return { ok: true, status: 200 };
}

export async function updateProjectListDetails({ listId, name, description }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  const cleanName = name === undefined ? undefined : cleanText(name);
  if (cleanName !== undefined && !cleanName) {
    return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
  }
  const updated = await updateProjectList(listId, {
    name: cleanName,
    description: description === undefined ? undefined : (cleanText(description) || null),
  });
  return { ok: true, status: 200, list: updated };
}
