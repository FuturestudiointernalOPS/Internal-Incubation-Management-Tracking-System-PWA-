import { NextResponse } from "next/server";

/**
 * IMPACTOS ROUTE PROTECTION MIDDLEWARE
 *
 * Protects authenticated routes by validating the session cookie.
 * Redirects unauthenticated users to /login.
 *
 * Public routes (no auth required):
 *   - / (the landing page: a signed-out visitor's front door, it only links to
 *     /login and reads nothing)
 *   - /login
 *   - /forgot-password
 *   - /setup-password/*
 *   - /api/auth/session-login
 *   - /api/auth/session
 *   - /api/auth/forgot-password
 *   - /api/auth/setup-password/*
 *   - /invite/*
 *   - /venture-invite/* (a member invitation link: the token is the credential)
 *   - /register-participant
 *   - /register-staff
 *   - /register/* (a group/family registration link)
 *   - /join/* (a public group join link)
 *   - /open/* (a reminder email's button: the route itself sends a signed-out
 *     reader to login or registration, and a signed-in one to the Venture)
 *   - /verify/* (public certificate verification)
 *   - /api/contacts (POST - registration)
 *   - /api/public/* (group lookup + registration + public course catalogue)
 *   - /api/webhooks/kkiapay (Kkiapay's own payment callback: the provider has
 *     no session, and the x-kkiapay-secret signature is the credential)
 *   - /api/integrations/whatsapp/webhook (Meta's callback: the HMAC signature
 *     over the raw body is the credential, verified in-route)
 *   - /api/lms/checkout-reconcile (a scheduler's replay of unclosed Kkiapay
 *     payments: the scheduler has no session, and the x-cron-secret shared
 *     secret is the credential — every OTHER /api/lms/* route stays behind a
 *     session)
 *   - /api/reminders/sweep (the daily reminder job: a clock has no session, and
 *     the x-cron-secret shared secret is the credential, checked in-route. Every
 *     OTHER /api/reminders/* and /api/ventures/[id]/reminders route stays behind
 *     a session — only the sweep is reachable without one)
 *   - /api/platform/scheduled-result-emails (a scheduler's call that releases
 *     the result emails whose delay has elapsed: the scheduler has no session,
 *     and the shared secret is the credential — every OTHER /api/platform/*
 *     route stays behind a session)
 *   - /api/tasks/notify-deadlines (the daily deadline reminder: a clock has no
 *     session, and the x-cron-secret shared secret is the credential, checked
 *     in-route — every OTHER /api/tasks/* route stays behind a session)
 *   - /api/recurring-sessions/sweep (the daily recurring-schedule run:
 *     a clock has no session, and the x-cron-secret shared secret is the
 *     credential, checked in-route — it sits outside /api/ventures so that no
 *     venture route is ever public)
 *   - /api/families (the ?registration_id= lookup is the public join path;
 *      every other branch requires a capability in-route)
 *   - /api/verify/* (public certificate verification)
 *   - /api/venture-member-invites/* (validate/accept an invitation)
 *   - /_next/*
 *   - /brand/*
 *   - /favicon.ico
 */

const publicPaths = [
  "/",
  "/login",
  "/activate",
  "/forgot-password",
  "/setup-password",
  "/invite",
  "/venture-invite",
  "/register-participant",
  "/register-staff",
  "/register",
  "/join",
  "/open",
  "/verify",
  "/member/investor/setup-password",
  "/investor/setup-password", // legacy address, kept for the redirect
  "/s",
  "/_next",
  "/brand",
  "/favicon.ico",
];

const publicApiPaths = [
  "/api/auth/login",
  "/api/auth/session-login",
  "/api/auth/session",
  "/api/auth/activate",
  "/api/auth/forgot-password",
  "/api/auth/setup-password",
  "/api/auth/invite",
  "/api/auth/invite-family",
  "/api/contacts",
  "/api/invites",
  "/api/public",
  "/api/webhooks/kkiapay",
  "/api/lms/checkout-reconcile",
  // Google Calendar: the push webhook (Google holds no session; the channel
  // token is the credential) and the scheduled sweep (a clock holds no session;
  // the shared cron secret is the credential). Without these the requests are
  // refused at the edge with 401 and never reach their own gate — the sweep
  // would look configured and silently never run, and push notifications would
  // be lost.
  "/api/integrations/google-calendar/webhook",
  "/api/integrations/google-calendar/cron",
  // Meta holds no session either. The HMAC signature over the raw body is the
  // credential, verified in-route; without this the callback is refused at the
  // edge and every reply and delivery status is silently lost.
  "/api/integrations/whatsapp/webhook",
  // The daily reminder sweep. A clock holds no session cookie, so without this
  // the request is refused at the edge with 401 and the route never runs — the
  // job would look "configured" and silently never send anything. The route's
  // own x-cron-secret gate is the credential; it answers 503 when no secret is
  // configured rather than degrading into an open send button.
  "/api/reminders/sweep",
  "/api/platform/scheduled-result-emails",
  // The daily VENTURE STAGE SWEEP. Same reasoning as the reminder sweep: a clock
  // holds no session cookie, so without this entry the request is refused at the
  // edge with 401 and the job silently never runs. The route's own x-cron-secret
  // gate is the credential and answers 503 when no secret is configured.
  "/api/reporting/stage-sweep",
  // The daily deadline reminder. A clock holds no session cookie, so without
  // this the request is refused at the edge with 401 and the route never runs —
  // the job would look "configured" and silently never notify anyone. The
  // route's own x-cron-secret gate is the credential. Every OTHER /api/tasks/*
  // route stays behind a session.
  "/api/tasks/notify-deadlines",
  // The daily RECURRING-SCHEDULE SWEEP: it creates the sessions of every live
  // schedule up to its horizon. A clock holds no session cookie; the route's own
  // x-cron-secret gate is the credential (503 when no secret is configured).
  // It lives outside the venture routes on purpose: none of those is public.
  "/api/recurring-sessions/sweep",
  "/api/families",
  "/api/verify",
  "/api/venture-member-invites",
  "/api/migrate",
  "/api/s",
  "/api/investor/register",
  "/api/investor/setup-password",
  // The invitation link's validation call. The token in the address is the
  // credential and the response only carries the invited email/name.
  "/api/investor/invitations",
  // Health probes: a load balancer / uptime monitor holds no session cookie.
  // They expose no data (see the routes), only liveness / readiness.
  "/api/health",
  "/api/ready",
];

// Soft-auth paths: let client-side handle auth via localStorage fallback.
// Middleware allows these through without a cookie; if truly unauthenticated,
// the route handler's requireAuth() call will return 401.
// Includes /api/participant and /api/notifications so routes with their own
// requireAuth() check can handle auth themselves instead of being blocked here.
const softAuthPaths = [
  "/member/participant",
  "/participant", // legacy address, kept so its redirect is not masked by auth
  "/api/participant",
  "/api/notifications",
  "/api/dashboard",
  "/api/engineering",
  "/api/user-groups",
  "/api/migrate",
  "/finance", // legacy address, kept for the redirect to the staff space
  "/staff/finance",
  "/api/finance",
];

// Static assets served from /public: a single root segment carrying a file
// extension (manifest.json, favicon.ico, icons, robots.txt…). They are public by
// nature and must never be answered with the login HTML. Without this guard an
// anonymous request to /manifest.json is redirected to /login (application/json
// expected, HTML returned) and the browser reports
// "Manifest: Line: 1, column: 1, Syntax error."
const STATIC_ASSET_RE =
  /^\/[^/]+\.(?:ico|png|jpe?g|gif|svg|webp|avif|txt|xml|json|webmanifest|woff2?|ttf|otf|eot|map)$/i;

/**
 * A correlation id for the request, reused from the caller when present.
 * Bounded so a hostile client cannot smuggle an unbounded header value into
 * every downstream log line.
 */
function correlationId(request) {
  try {
    const incoming = request?.headers?.get?.("x-request-id");
    if (incoming && incoming.trim()) return incoming.trim().slice(0, 128);
  } catch {
    // A request shape without headers (middleware unit tests) — generate one.
  }
  try {
    if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  } catch {
    // fall through to a time-based id
  }
  return `req_${Date.now().toString(36)}`;
}

/** A `next()` pass-through carrying the correlation id to the route and back. */
function nextWithId(request, requestId) {
  try {
    const headers = new Headers(request?.headers);
    headers.set("x-request-id", requestId);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("x-request-id", requestId);
    return response;
  } catch {
    return NextResponse.next();
  }
}

function isOrganizationApi(pathname) {
  return pathname === "/api/org" || pathname.startsWith("/api/org/")
    || pathname === "/api/platform/organizations" || pathname.startsWith("/api/platform/organizations/");
}

function privateOrganizationResponse(response, pathname) {
  if (isOrganizationApi(pathname)) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.append("Vary", "Cookie");
  }
  return response;
}

function isLocalOrganizationPreview(request) {
  if (process.env.NODE_ENV !== "development"
    || request.nextUrl.searchParams?.get("preview") !== "1") return false;
  return /^\/o\/(?!select(?:\/|$))[^/]+(?:\/(?:lms(?:\/[^/]+)?|venture|programs))?$/.test(request.nextUrl.pathname);
}

export function proxy(request) {
  const { pathname } = request.nextUrl;
  const requestId = correlationId(request);

  // The explicitly requested mock portal is available only in local development.
  if (isLocalOrganizationPreview(request)) {
    return nextWithId(request, requestId);
  }

  // Static assets never require a session.
  if (STATIC_ASSET_RE.test(pathname)) {
    return nextWithId(request, requestId);
  }

  // Allow public paths
  for (const publicPath of publicPaths) {
    if (pathname === publicPath || pathname.startsWith(publicPath + "/")) {
      return nextWithId(request, requestId);
    }
  }

  // Allow public API paths
  for (const publicPath of publicApiPaths) {
    if (pathname === publicPath || pathname.startsWith(publicPath + "/")) {
      return nextWithId(request, requestId);
    }
  }

  // Soft-auth paths: allow through even without cookie; client-side handles auth
  for (const softPath of softAuthPaths) {
    if (pathname === softPath || pathname.startsWith(softPath + "/")) {
      return nextWithId(request, requestId);
    }
  }

  // Check for session cookie
  const sessionCookie = request.cookies.get("impactos_session");

  if (!sessionCookie) {
    // For API routes, return 401
    if (pathname.startsWith("/api/")) {
      const response = NextResponse.json(
        { success: false, error: isOrganizationApi(pathname) ? "errors.authRequired" : "Authentication required." },
        { status: 401 },
      );
      response.headers.set("x-request-id", requestId);
      return privateOrganizationResponse(response, pathname);
    }

    // For page routes, redirect to login
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return privateOrganizationResponse(nextWithId(request, requestId), pathname);
}

export const config = {
  matcher: [
    // Match all routes except static files
    "/((?!_next/static|_next/image|favicon.ico|brand).*)",
  ],
};
