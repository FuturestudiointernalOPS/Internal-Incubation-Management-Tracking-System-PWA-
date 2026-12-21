/**
 * CRM project list members service — decisions for adding/removing members.
 * No SQL, no HTTP.
 */
import {
  resolvePersonIdentity,
  resolveOrCreateContactIdentity,
  addContactEmail,
  listContactEmails,
  normalizeEmail,
} from "@/models/contactIdentity";
import { getProjectListById, getProjectListWithDetails } from "@/models/crm/projectLists";
import {
  findProjectListMember,
  getProjectListMemberById,
  insertProjectListMember,
  updateProjectListMember,
  setProjectListMemberStatus,
  getContactEmailByCid,
} from "@/models/crm/projectListMembers";

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function existingMemberRefusal(listId, contactCid) {
  const existing = await findProjectListMember(listId, contactCid);
  return existing
    ? { ok: false, status: 409, error: "crm.projectLists.errors.alreadyOnList" }
    : null;
}

function validateFieldValues(fields, fieldValues) {
  const values = fieldValues && typeof fieldValues === "object" && !Array.isArray(fieldValues)
    ? fieldValues
    : {};
  const allowed = new Set((fields || []).map((f) => String(f.id)));
  for (const key of Object.keys(values)) {
    if (!allowed.has(String(key))) {
      return { ok: false, error: "crm.projectLists.errors.fieldInvalid" };
    }
  }
  return { ok: true, values };
}

export async function addListMember({ listId, person = {}, actor }) {
  const list = await getProjectListWithDetails(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  if (list.status !== "active") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.listArchived" };
  }

  const email = cleanText(person.email).toLowerCase();
  // ImpactOS has no WhatsApp column: WhatsApp is derived from the phone.
  // Use a supplied WhatsApp number only when no phone was provided.
  const phone = cleanText(person.phone) || cleanText(person.whatsapp) || null;
  const name = cleanText(person.name) || null;

  const fieldCheck = validateFieldValues(list.fields, person.fieldValues);
  if (!fieldCheck.ok) {
    return { ok: false, status: 400, error: fieldCheck.error };
  }

  const identity = await resolvePersonIdentity({ email, phone });
  let contactCid = null;

  if (identity.status === "conflict") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" };
  }

  if (identity.status === "matched") {
    contactCid = identity.contact_cid;
    const refusal = await existingMemberRefusal(listId, contactCid);
    if (refusal) return refusal;
    if (email) {
      const contact = await getContactEmailByCid(contactCid);
      const knownEmails = [
        { email: contact?.email },
        ...((await listContactEmails(contactCid)) || []),
      ]
        .map((row) => normalizeEmail(row?.email))
        .filter(Boolean);
      if (!knownEmails.includes(email)) {
        const addResult = await addContactEmail({
          contactCid,
          email,
          actorCid: actor?.cid ?? null,
          source: "crm_list",
        });
        if (!addResult?.ok) {
          return { ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" };
        }
      }
    }
  } else {
    if (!email) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.emailRequired" };
    }
    if (!name) {
      return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
    }
    contactCid = await resolveOrCreateContactIdentity({
      email,
      name,
      phone,
      role: "member",
    });
    if (!contactCid) {
      // Re-check: conflict could be flagged by a race; treat as conflict.
      const recheck = await resolvePersonIdentity({ email, phone });
      if (recheck.status === "conflict") {
        return { ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" };
      }
      return { ok: false, status: 500, error: "crm.projectLists.errors.createContactFailed" };
    }
  }

  const refusal = await existingMemberRefusal(listId, contactCid);
  if (refusal) return refusal;

  const member = await insertProjectListMember({
    listId,
    contactCid,
    organisation: cleanText(person.organisation) || null,
    jobTitle: cleanText(person.jobTitle) || null,
    description: cleanText(person.description) || null,
    fieldValues: fieldCheck.values,
    addedVia: person.addedVia === "import" ? "import" : "manual",
    importId: person.importId ?? null,
    createdBy: actor?.cid ?? null,
  });

  return { ok: true, status: 201, member };
}

export async function removeListMember({ listId, memberId }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  const member = await getProjectListMemberById(memberId);
  if (!member || String(member.list_id) !== String(listId)) {
    return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  }
  const updated = await setProjectListMemberStatus(memberId, "archived");
  return { ok: true, status: 200, member: updated };
}

export async function restoreListMember({ listId, memberId }) {
  const list = await getProjectListById(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  const member = await getProjectListMemberById(memberId);
  if (!member || String(member.list_id) !== String(listId)) {
    return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  }
  const updated = await setProjectListMemberStatus(memberId, "active");
  return { ok: true, status: 200, member: updated };
}

export async function updateListMember({ listId, memberId, patch = {} }) {
  const list = await getProjectListWithDetails(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  const member = await getProjectListMemberById(memberId);
  if (!member || String(member.list_id) !== String(listId)) {
    return { ok: false, status: 404, error: "crm.projectLists.errors.memberNotFound" };
  }
  const updates = {};
  if (patch.organisation !== undefined) updates.organisation = cleanText(patch.organisation) || null;
  if (patch.jobTitle !== undefined) updates.jobTitle = cleanText(patch.jobTitle) || null;
  if (patch.description !== undefined) updates.description = cleanText(patch.description) || null;
  if (patch.fieldValues !== undefined) {
    const fieldCheck = validateFieldValues(list.fields, patch.fieldValues);
    if (!fieldCheck.ok) return { ok: false, status: 400, error: fieldCheck.error };
    updates.fieldValues = fieldCheck.values;
  }
  const updated = await updateProjectListMember(memberId, updates);
  return { ok: true, status: 200, member: updated };
}
