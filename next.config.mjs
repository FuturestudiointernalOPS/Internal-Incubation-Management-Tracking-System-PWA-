import {
  spaceRedirects,
  retiredDashboardRedirects,
  screenRedirectsForNext,
} from "./src/spaces/redirects.js";
import { FRAME_ANCESTORS_CSP } from "./src/lib/platform/embedParents.js";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async headers() {
    // Security headers applied to every response. The CSP is shipped REPORT-ONLY
    // on purpose: the app relies on inline scripts (the theme bootstrap) and
    // third-party frames, so an enforcing policy must be designed with that in
    // mind rather than guessed here. The other headers are safe to enforce.
    const cspReportOnly = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      // Inter and JetBrains Mono come from Google Fonts (globals.css @import): the
      // stylesheet from fonts.googleapis.com, the files from fonts.gstatic.com.
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https:",
      "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
        ],
      },
      {
        // A PUBLIC FORM may be FRAMED by the marketing site (embedded lead gate).
        // An enforcing frame-ancestors policy makes browsers ignore the global
        // X-Frame-Options: SAMEORIGIN on these paths only; every other route
        // keeps the SAMEORIGIN rule from the catch-all above.
        source: "/s/:path*",
        headers: [{ key: "Content-Security-Policy", value: FRAME_ANCESTORS_CSP }],
      },
    ];
  },

  async redirects() {
    return [
      // The retired per-profile dashboards. Every member now opens ONE dashboard,
      // so these addresses lead there instead of showing a second, narrower home.
      ...retiredDashboardRedirects(),
      // Every legacy space address → its new home. The list lives in a plain
      // module so it can be tested; SPACE_REDIRECTS_PERMANENT flips the whole
      // set from temporary (307, reversible) to permanent (308, cached).
      ...spaceRedirects(),
      // The screen moves, generated from the address catalogue. Every entry is a
      // retired address of a screen that has finished its move; while a move is
      // pending the list stays empty and the old address keeps serving.
      ...screenRedirectsForNext(),
      {
        source: "/sa-hq-sp-2026-v1/:path*",
        destination: "/admin",
        permanent: true,
      },
      {
        source: "/sa-hq-sp-2026-v1",
        destination: "/admin",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
