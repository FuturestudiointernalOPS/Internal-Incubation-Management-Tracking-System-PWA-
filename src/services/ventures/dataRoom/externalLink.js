/**
 * THE VENTURE'S EXTERNAL ADDRESS — one link to everything about it.
 *
 * The staff Data Room tab does not list documents: it names the room and points
 * at the one place where the Venture's information actually lives (a shared
 * drive, a workspace, a registry page). That address is a property of the ROOM,
 * not of a category and not of a document, so it is stored on its own.
 *
 * Who may read it: anyone the Data Room lets in.
 * Who may set it: whoever decides what the Venture must provide — the same
 * `canConfigureRequirements` right as a requirement level. Filing documents is
 * still a separate right, untouched here.
 */

import {
  ensureDataRoomSchema,
  selectDataRoomExternalLink,
  upsertDataRoomExternalLink,
  deleteDataRoomExternalLink,
} from "@/models/ventureDataRoomStore";
import { isDataRoomExternalLink } from "@/lib/dataRoom";
import { resolveDataRoomViewer } from "./access";
import { audit, cleanText, refusal } from "./shared";

/** The link, plus whether this viewer may change it. */
export async function getDataRoomExternalLink({ ventureId, session, database } = {}) {
  const viewer = await resolveDataRoomViewer({ ventureId, session, database });
  if (!viewer.allowed) return refusal(404, "errors.notFound");

  await ensureDataRoomSchema(database);
  const result = await selectDataRoomExternalLink(ventureId, database);
  const row = result.rows?.[0] || null;

  return {
    ok: true,
    can_edit: Boolean(viewer.canConfigureRequirements),
    link: row
      ? { url: row.url, label: row.label || null, updated_at: row.updated_at || null }
      : null,
  };
}

/**
 * Set the address, or remove it by sending an empty one.
 *
 * Only `http(s)` is accepted: anything else (a `javascript:` or `data:` URL) is
 * a link the room would hand to a browser, so it never reaches storage.
 */
export async function setDataRoomExternalLink({ ventureId, session, url, label, database } = {}) {
  const viewer = await resolveDataRoomViewer({ ventureId, session, database });
  if (!viewer.allowed) return refusal(404, "errors.notFound");
  if (!viewer.canConfigureRequirements) return refusal(403, "errors.insufficientPermissions");

  await ensureDataRoomSchema(database);
  const cleanUrl = cleanText(url, 2000) || "";

  if (!cleanUrl) {
    await deleteDataRoomExternalLink(ventureId, database);
    await audit(ventureId, "DATA_ROOM_EXTERNAL_LINK_CLEARED", session, {}, database);
    return { ok: true, link: null };
  }

  if (!isDataRoomExternalLink(cleanUrl)) return refusal(400, "dataRoom.errors.linkInvalid");

  const cleanLabel = cleanText(label, 200) || null;
  await upsertDataRoomExternalLink(
    { ventureRef: ventureId, url: cleanUrl, label: cleanLabel, actorCid: session.cid || "system" },
    database,
  );
  await audit(ventureId, "DATA_ROOM_EXTERNAL_LINK_SET", session, { url: cleanUrl }, database);

  return { ok: true, link: { url: cleanUrl, label: cleanLabel } };
}
