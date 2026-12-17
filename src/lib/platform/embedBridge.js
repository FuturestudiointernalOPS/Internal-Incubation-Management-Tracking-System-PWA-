/**
 * THE PUBLIC FORM ↔ ITS EMBEDDING PAGE (browser bridge).
 *
 * When a public run is opened inside an iframe on an approved site, the form
 * reports its height (on load, on resize and whenever the content changes) and
 * tells the parent once a submission was accepted by the server. Every message
 * is addressed to an approved origin — never "*" — and nothing is sent when the
 * page is not embedded.
 */

import { EMBED_PARENT_ORIGINS } from "@/lib/platform/embedParents";

/** True only when the page lives inside another window (an iframe). */
export function isEmbedded() {
  try {
    return typeof window !== "undefined" && Boolean(window.parent) && window.parent !== window;
  } catch {
    return false;
  }
}

/** Post one message to every approved parent origin (never "*"). */
export function postToEmbedParent(type, detail = {}) {
  if (!isEmbedded()) return;
  const message = { type, ...detail };
  for (const origin of EMBED_PARENT_ORIGINS) {
    try {
      window.parent.postMessage(message, origin);
    } catch {
      // A parent that is not listening simply ignores the message.
    }
  }
}

/**
 * Keep the parent iframe as tall as the form: on load, on resize and whenever
 * the content changes height (a section switch, a validation message, the
 * success state). Returns the cleanup the caller's effect needs.
 */
export function watchEmbedHeight() {
  if (!isEmbedded()) return () => {};

  let frame = 0;
  const report = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const root = document.getElementById("impactos-embed-root");
      const height = Math.ceil(root ? root.getBoundingClientRect().height : document.body.scrollHeight);
      postToEmbedParent("impactos:height", { height });
    });
  };

  report();
  window.addEventListener("resize", report);
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(report) : null;
  if (observer) observer.observe(document.body);

  return () => {
    window.removeEventListener("resize", report);
    if (observer) observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
  };
}
