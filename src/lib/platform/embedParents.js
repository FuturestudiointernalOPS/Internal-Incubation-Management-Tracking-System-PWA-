/**
 * THE SITES ALLOWED TO FRAME A PUBLIC FORM (/s/<slug>).
 *
 * One plain module — no aliases, no client-only code — so the CSP header in
 * next.config.mjs and the postMessage targets in the public run page read the
 * same list and can never drift apart.
 */
const DEV_PARENT_ORIGINS =
  process.env.NODE_ENV === "production"
    ? []
    : ["http://localhost:3000", "http://127.0.0.1:3000"];

export const EMBED_PARENT_ORIGINS = [
  "https://futurestudio.bj",
  "https://www.futurestudio.bj",
  ...DEV_PARENT_ORIGINS,
];

/** The enforcing policy that opens the public form to those origins. */
export const FRAME_ANCESTORS_CSP = [
  "frame-ancestors 'self'",
  ...EMBED_PARENT_ORIGINS,
].join(" ");
