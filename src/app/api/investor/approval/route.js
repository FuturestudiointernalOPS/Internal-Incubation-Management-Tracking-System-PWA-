import { initDb } from "@/lib/db";
import { NextResponse } from "next/server";
import { requireAuth } from "@/server/auth/guards";
import { requireAuthorization } from "@/models/authorization/index";
import { sendStandaloneEmail } from "@/lib/email";
import {
  getInvestorWithContactByProfileId,
  listInvestorsByApprovalStatus,
  notifyInvestorOfApprovalStatus,
  setInvestorApprovalStatus,
  setInvestorQualification,
  setInvestorReviewNotes,
} from "@/models/investorRelations";
import { getSession } from "@/server/auth/session";

/** GET /api/investor/approval — list investors by status (admin only) */
export async function GET(req) {
  try {
    await initDb();
    const authError = await requireAuth(["super_admin", "staff"]);
    if (authError) return authError;

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search") || "";

    const result = await listInvestorsByApprovalStatus({ status, search });
    return NextResponse.json({ success: true, investors: result.rows });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/investor/approval — recommend / approve / reject / suspend.
 *
 *   recommend  records the reviewer's recommendation and notes. It does NOT
 *              change the approval status and sends nothing to the investor.
 *   approve / reject / suspend  decide, and e-mail the investor.
 *
 * Two text fields, kept apart on purpose:
 *   notes   internal review notes — stored, never e-mailed.
 *   reason  the explanation given to the investor — stored AND e-mailed.
 */
export async function POST(req) {
  try {
    await initDb();
    const authError = await requireAuthorization("investor", "edit");
    if (authError) return authError;

    const { profile_id, action, reason, notes } = await req.json();

    if (!profile_id || !action) {
      return NextResponse.json({ success: false, error: "profile_id and action required" }, { status: 400 });
    }

    const validActions = ["recommend", "approve", "reject", "suspend"];
    if (!validActions.includes(action)) {
      return NextResponse.json({ success: false, error: "Invalid action" }, { status: 400 });
    }

    // The reviewer is whoever is signed in, never a name sent by the page.
    const session = await getSession();
    const reviewer = session?.name || session?.cid || null;

    if (action === "recommend") {
      await setInvestorQualification(profile_id, "recommended");
      if (notes || reason) await setInvestorReviewNotes(profile_id, notes || reason, reviewer);
      return NextResponse.json({ success: true });
    }

    const statusMap = { approve: "approved", reject: "rejected", suspend: "suspended" };
    const newStatus = statusMap[action];

    // Update profile
    await setInvestorApprovalStatus(profile_id, newStatus);

    // Internal notes win over the investor-facing reason as the stored note;
    // only `reason` is ever e-mailed (below).
    if (notes || reason) {
      await setInvestorReviewNotes(profile_id, notes || reason, reviewer);
    }

    // Get investor with contact info for notification
    const investorResult = await getInvestorWithContactByProfileId(profile_id);

    const investorRow = investorResult.rows[0];
    if (investorRow && investorRow.email) {
      const statusLabels = { approved: "approved", rejected: "rejected", suspended: "suspended" };
      try {
        await sendStandaloneEmail({
          to: investorRow.email,
          subject: `Investor Account ${statusLabels[newStatus]}`,
          email_type: "investor_decision",
          contact_cid: investorRow.user_id,
          body: `Hello ${investorRow.name || ""},\n\nYour investor account has been ${statusLabels[newStatus]}${reason ? `.\n\nReason: ${reason}` : "."}\n\n${newStatus === "approved" ? "You can now access Investor OS at " + (await import("@/lib/appUrl")).resolveAppUrl() + "/login" : "Please contact Future Studio for more information."}\n\n— Future Studio Team`,
        });
      } catch (_) {}

      // Create notification
      try {
        await notifyInvestorOfApprovalStatus(
          investorRow.user_id,
          `Investor Account ${statusLabels[newStatus]}`,
          `Your investor account has been ${statusLabels[newStatus]}.${newStatus === "approved" ? " Welcome to Investor OS!" : ""}`,
        );
      } catch (_) {}
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
