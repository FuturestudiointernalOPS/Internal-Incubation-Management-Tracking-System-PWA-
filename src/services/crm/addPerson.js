/**
 * Add a person from the CRM, never twice (SERVICE layer).
 *
 * Matching is `resolvePersonIdentity` (no new matching code):
 *   same email (main or alternative)       → { status: "exists", cid }   nothing created
 *   same phone, new email                   → { status: "phone_match", cid, name } until
 *                                             the user confirms; then the email is added
 *                                             as an alternative → { status: "linked", cid }
 *   email and phone point to two people     → { status: "conflict" } (sent to Duplicates)
 *   no match                                → a new MEMBER → { status: "created", cid }
 *
 * What the form says about the person (organisation, job title, what they do,
 * how we met) is kept on their timeline as the "person added" event, so
 * nothing new is stored on `contacts`.
 */
import {
  resolvePersonIdentity,
  resolveOrCreateContactIdentity,
  addContactEmail,
  fillContactPhones,
  normalizeEmail,
} from "@/models/contactIdentity";
import { getContactByCid } from "@/models/contacts/contactStore";
import { addContactTimelineEvent } from "@/services/contacts/timeline";

const clean = (value, max = 500) => String(value ?? "").trim().slice(0, max);

export function validatePersonInput(input) {
  const person = {
    name: clean(input?.name, 200),
    email: normalizeEmail(input?.email),
    phone: clean(input?.phone, 40),
    whatsapp: clean(input?.whatsapp, 40),
    organisation: clean(input?.organisation, 200),
    jobTitle: clean(input?.jobTitle, 200),
    description: clean(input?.description, 2000),
    howWeMet: clean(input?.howWeMet, 2000),
  };
  if (!person.name) return { ok: false, error: "crm.people.addPerson.nameRequired" };
  if (!person.email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(person.email)) return { ok: false, error: "crm.people.addPerson.emailRequired" };
  return { ok: true, person };
}

export async function addPerson(input, { actorCid = null, confirmLinkTo = null } = {}) {
  const checked = validatePersonInput(input);
  if (!checked.ok) return { status: "invalid", error: checked.error };
  const { person } = checked;

  const identity = await resolvePersonIdentity({ email: person.email, phone: person.phone || person.whatsapp });
  if (identity.status === "conflict") return { status: "conflict", matches: identity.matches.map((match) => match.contact_cid) };

  if (identity.status === "matched") {
    const cid = identity.contact_cid;
    const byEmail = identity.sources.some((source) => source.endsWith("email"));
    if (byEmail) return { status: "exists", cid };

    if (confirmLinkTo !== cid) {
      const existing = await getContactByCid(cid);
      return { status: "phone_match", cid, name: existing?.rows?.[0]?.name || null };
    }
    const added = await addContactEmail({ contactCid: cid, email: person.email, actorCid, source: "crm" });
    if (!added.ok) return { status: "invalid", error: "crm.people.addPerson.emailTaken" };
    return { status: "linked", cid };
  }

  const cid = await resolveOrCreateContactIdentity({ email: person.email, name: person.name, role: "member", status: "approved" });
  if (!cid) return { status: "invalid", error: "crm.people.addPerson.emailRequired" };
  await fillContactPhones({ contactCid: cid, phone: person.phone, alternativePhone: person.whatsapp });
  await addContactTimelineEvent({
    cid,
    eventType: "person_added",
    description: "Added from the CRM",
    actorCid,
    metadata: {
      organisation: person.organisation || null,
      jobTitle: person.jobTitle || null,
      description: person.description || null,
      howWeMet: person.howWeMet || null,
    },
  });
  return { status: "created", cid };
}
