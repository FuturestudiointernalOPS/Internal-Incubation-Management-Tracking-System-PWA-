import { NextResponse } from "next/server";
import { initDb } from "@/lib/db";
import { resolveSweepAuthorization, secretMatches } from "@/services/authorization/scheduledSweeps";
import { ensureVentureSchema } from "@/services/ventures/schema";
import { sweepSchedules } from "@/services/ventures/recurringSchedules/materialize";

/**
 * POST /api/recurring-sessions/sweep — the daily run of recurring schedules.
 *
 * Every LIVE schedule gets its sessions created up to the horizon (60 days), so a
 * weekly rhythm keeps appearing on the calendars week after week. Activating a
 * schedule already creates its first 60 days; this only moves the horizon.
 *
 *   curl -X POST "$APP_URL/api/recurring-sessions/sweep" -H "x-cron-secret: $CRON_SECRET"
 *
 * Same credentials as the platform's other scheduled sweeps. Running it twice is
 * SAFE: one session per occurrence is enforced by a unique index.
 */
export async function POST(req) {
  try {
    const { searchParams } = new URL(req.url);
    // `x-cron-secret` for a hand-made call; `Authorization: Bearer` is what
    // Vercel Cron sends on its own when CRON_SECRET is set.
    const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "") || null;
    const presented = req.headers.get("x-cron-secret") || bearer || searchParams.get("key");
    const configured = process.env.CRON_SECRET;

    const authorization = resolveSweepAuthorization({
      isConfigured: Boolean(configured),
      presentedKey: presented,
    });
    if (!authorization.ok) {
      return NextResponse.json({ success: false, error: authorization.error }, { status: authorization.status });
    }
    if (!secretMatches(presented, configured)) {
      return NextResponse.json({ success: false, error: "errors.insufficientPermissions" }, { status: 403 });
    }

    await initDb();
    await ensureVentureSchema();
    const report = await sweepSchedules();
    return NextResponse.json({ success: true, ...report });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/** Vercel Cron calls with GET; it runs the same sweep as POST. */
export const GET = POST;
