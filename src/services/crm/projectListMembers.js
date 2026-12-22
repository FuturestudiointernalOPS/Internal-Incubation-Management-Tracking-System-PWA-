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
  normalizePhone,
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

import { copyTemplateStepsForMember } from "./listMemberSteps";

export async function createMemberWithSteps(payload) {
  const member = await insertProjectListMember(payload);
  if (member?.id) {
    await copyTemplateStepsForMember({ listId: payload.listId, memberId: member.id });
  }
  return member;
}

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function existingMemberRefusal(listId, contactCid) {
  const existing = await findProjectListMember(listId, contactCid);
  return existing
    ? { ok: false, status: 409, error: "crm.projectLists.errors.alreadyOnList", existing }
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

function normalizePerson(person = {}) {
  const email = cleanText(person.email).toLowerCase();
  // ImpactOS has no WhatsApp column: WhatsApp is derived from the phone.
  // Use a supplied WhatsApp number only when no phone was provided.
  const phone = cleanText(person.phone) || cleanText(person.whatsapp) || "";
  return {
    name: cleanText(person.name) || "",
    email,
    phone,
    organisation: cleanText(person.organisation) || "",
    jobTitle: cleanText(person.jobTitle) || "",
    description: cleanText(person.description) || "",
  };
}

function hasAnyIdentity(person) {
  return Boolean(person.name || person.email || person.phone);
}

/**
 * Add the person's email as an alternative email of the matched contact when it
 * is new to them. Returns a to_review outcome when the email belongs to someone else.
 */
async function addAlternativeEmailIfNew({ contactCid, normalized, actor, identity, fieldValues }) {
  if (!normalized.email) return null;
  const contact = await getContactEmailByCid(contactCid);
  const knownEmails = [{ email: contact?.email }, ...((await listContactEmails(contactCid)) || [])]
    .map((row) => normalizeEmail(row?.email))
    .filter(Boolean);
  if (knownEmails.includes(normalized.email)) return null;
  const addResult = await addContactEmail({
    contactCid,
    email: normalized.email,
    actorCid: actor?.cid ?? null,
    source: "crm_list",
  });
  if (addResult?.ok) return null;
  return { ok: true, outcome: "to_review", reason: "identityConflict", identity, normalized, fieldValues };
}

export async function resolveListPerson({
  listId,
  list,
  person = {},
  actor,
  flagConflicts = true,
  dryRun = false,
  linkEmailWhenOnList = false,
}) {
  const normalized = normalizePerson(person);
  const fieldCheck = validateFieldValues(list?.fields || [], person.fieldValues);
  if (!fieldCheck.ok) {
    return { ok: false, status: 400, error: fieldCheck.error, normalized, fieldValues: {} };
  }

  if (!hasAnyIdentity(normalized)) {
    return { ok: true, outcome: "skipped", reason: "noIdentity", normalized, fieldValues: fieldCheck.values };
  }

  const identity = await resolvePersonIdentity(
    { email: normalized.email, phone: normalized.phone || null },
    { flagConflicts },
  );

  if (identity.status === "conflict") {
    return {
      ok: true,
      outcome: "to_review",
      reason: "identityConflict",
      identity,
      normalized,
      fieldValues: fieldCheck.values,
    };
  }

  if (identity.status === "matched") {
    const contactCid = identity.contact_cid;
    const existing = await findProjectListMember(listId, contactCid);
    if (existing) {
      // Import (re-)links a new email even when the person is already on the list;
      // manual add refuses with no side effect.
      if (!dryRun && linkEmailWhenOnList) {
        const refusal = await addAlternativeEmailIfNew({ contactCid, normalized, actor, identity, fieldValues: fieldCheck.values });
        if (refusal) return refusal;
      }
      return {
        ok: true,
        outcome: "matched_existing",
        reason: "alreadyOnList",
        contactCid,
        existingMember: existing,
        identity,
        normalized,
        fieldValues: fieldCheck.values,
      };
    }

    if (!dryRun) {
      const refusal = await addAlternativeEmailIfNew({ contactCid, normalized, actor, identity, fieldValues: fieldCheck.values });
      if (refusal) return refusal;
    }

    return {
      ok: true,
      outcome: "matched",
      contactCid,
      identity,
      normalized,
      fieldValues: fieldCheck.values,
    };
  }

  // new
  if (!normalized.email) {
    return {
      ok: true,
      outcome: "skipped",
      reason: "emailRequired",
      identity,
      normalized,
      fieldValues: fieldCheck.values,
    };
  }
  if (!normalized.name) {
    if (dryRun) {
      return {
        ok: true,
        outcome: "to_review",
        reason: "nameRequired",
        identity,
        normalized,
        fieldValues: fieldCheck.values,
      };
    }
    return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
  }

  if (dryRun) {
    return {
      ok: true,
      outcome: "created",
      contactCid: null,
      identity,
      normalized,
      fieldValues: fieldCheck.values,
    };
  }

  const contactCid = await resolveOrCreateContactIdentity({
    email: normalized.email,
    name: normalized.name,
    phone: normalized.phone || null,
    role: "member",
  });
  if (!contactCid) {
    const recheck = await resolvePersonIdentity(
      { email: normalized.email, phone: normalized.phone || null },
      { flagConflicts },
    );
    if (recheck.status === "conflict") {
      return {
        ok: true,
        outcome: "to_review",
        reason: "identityConflict",
        identity: recheck,
        normalized,
        fieldValues: fieldCheck.values,
      };
    }
    return { ok: false, status: 500, error: "crm.projectLists.errors.createContactFailed", normalized, fieldValues: fieldCheck.values };
  }

  return {
    ok: true,
    outcome: "created",
    contactCid,
    identity,
    normalized,
    fieldValues: fieldCheck.values,
  };
}

export function personDedupKey(person = {}) {
  const email = normalizeEmail(person.email);
  if (email) return `email:${email}`;
  const phone = normalizePhone(person.phone || person.whatsapp);
  if (phone) return `phone:${phone}`;
  return "";
}

export async function addListMember({ listId, person = {}, actor }) {
  const list = await getProjectListWithDetails(listId);
  if (!list) return { ok: false, status: 404, error: "crm.projectLists.errors.notFound" };
  if (list.status !== "active") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.listArchived" };
  }

  const resolved = await resolveListPerson({
    listId,
    list,
    person,
    actor,
    flagConflicts: true,
    dryRun: false,
  });
  if (!resolved.ok) return { ok: false, status: resolved.status, error: resolved.error };

  if (resolved.outcome === "to_review" && resolved.reason === "identityConflict") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.identityConflict" };
  }
  if (resolved.outcome === "skipped" && resolved.reason === "noIdentity") {
    return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
  }
  if (resolved.outcome === "skipped" && resolved.reason === "emailRequired") {
    return { ok: false, status: 400, error: "crm.projectLists.errors.emailRequired" };
  }
  if (resolved.outcome === "to_review" && resolved.reason === "nameRequired") {
    return { ok: false, status: 400, error: "crm.projectLists.errors.nameRequired" };
  }
  if (resolved.outcome === "matched_existing") {
    return { ok: false, status: 409, error: "crm.projectLists.errors.alreadyOnList" };
  }
  if (!resolved.contactCid) {
    return { ok: false, status: 500, error: "crm.projectLists.errors.createContactFailed" };
  }

  // Guard against race after creation/resolution.
  const refusal = await existingMemberRefusal(listId, resolved.contactCid);
  if (refusal) return { ok: false, status: refusal.status, error: refusal.error };

  const member = await createMemberWithSteps({
    listId,
    contactCid: resolved.contactCid,
    organisation: resolved.normalized.organisation || null,
    jobTitle: resolved.normalized.jobTitle || null,
    description: resolved.normalized.description || null,
    fieldValues: resolved.fieldValues,
    addedVia: person.addedVia === "import" ? "import" : "manual",
    importId: person.importId ?? null,
    createdBy: actor?.cid ?? null,
  });

  return { ok: true, status: 201, member, outcome: resolved.outcome };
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
