import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { getSession } from "@/server/auth/session";
import {
  getDataRoomExternalLink,
  setDataRoomExternalLink,
} from "@/services/ventures/dataRoom";

/**
 * /api/ventures/[id]/data-room/link — the ONE external address of a Venture's
 * information, the link the staff Data Room tab stands on.
 *
 * GET — anyone the Data Room lets in. `can_edit` tells the screen whether to
 *       offer the button; the gate is here, not there.
 * PUT — whoever decides what the Venture must provide (the Venture Manager, a
 *       reviewer, a portfolio holder). An empty `url` removes the link.
 *
 * It is deliberately its own address: the catalogue read mints a signed URL per
 * document, which is a lot of work for a screen that shows one link.
 */

const fail = (result) =>
  NextResponse.json({ success: false, error: result.error }, { status: result.status || 400 });

export const GET = createHandler(async (req, { params }) => {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "errors.authRequired" }, { status: 401 });
  }

  const result = await getDataRoomExternalLink({ ventureId: id, session });
  if (!result.ok) return fail(result);

  const { ok: _ok, ...data } = result;
  return NextResponse.json({ success: true, ...data });
});

export const PUT = createHandler(async (req, { params }) => {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, error: "errors.authRequired" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const result = await setDataRoomExternalLink({
    ventureId: id,
    session,
    url: body?.url,
    label: body?.label,
  });
  if (!result.ok) return fail(result);

  return NextResponse.json({ success: true, link: result.link });
});
