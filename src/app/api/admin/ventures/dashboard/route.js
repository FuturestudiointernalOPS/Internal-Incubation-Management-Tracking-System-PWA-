import { NextResponse } from "next/server";
import { createHandler } from "@/lib/api/createHandler";
import { requireAuthorization } from "@/models/authorization/index";
import { isInternalVentureIdentity } from "@/services/ventures/portfolioAccess";
import { buildVenturePortfolio } from "@/services/ventures/portfolio";

/**
 * GET /api/admin/ventures/dashboard — the Super Admin's Portfolio overview.
 *
 * One read across the whole portfolio: Ventures by phase, Ventures by sector,
 * the distribution across the four investment-readiness levels, and how many
 * Parcours are running. This is the data behind the DASHBOARD entry the sidebar
 * shows under VENTURES, and it is deliberately portfolio-wide — a per-Venture
 * read already exists at `GET /api/ventures/[id]/dashboard`.
 *
 * The build is a pure read and never writes. The gate is `ventures.view_all`
 * — the portfolio perimeter right the Super Admin holds by default — with the
 * same staff-only surface as `/api/reporting/portfolio`, never a role name.
 */
export const GET = createHandler(async (req) => {
  if (!isInternalVentureIdentity(req.session?.role)) {
    return NextResponse.json(
      { success: false, error: "errors.insufficientPermissions" },
      { status: 403 },
    );
  }

  const authError = await requireAuthorization("ventures", "view_all", 1);
  if (authError) return authError;

  const portfolio = await buildVenturePortfolio();
  return NextResponse.json({ success: true, portfolio });
});
