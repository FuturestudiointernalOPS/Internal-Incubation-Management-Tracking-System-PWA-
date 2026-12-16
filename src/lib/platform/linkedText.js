/**
 * AUTHOR TEXT → SAFE HTML WITH LINKS (platform forms).
 *
 * A form's description, instructions and disclaimer are authored as plain text
 * by an admin. This helper turns `[the words](https://example.com)` — or a bare
 * http(s) URL — into a real anchor, and escapes everything else. The only tags
 * that can therefore reach the page are links this function built itself,
 * which the shared sanitiser then re-validates (http/https only, opens in a
 * new tab).
 *
 * Newlines become `<br/>` so a multi-line disclaimer keeps its shape.
 */

import { sanitizeRichText } from "@/lib/lms/richText";

const ESCAPES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#x27;",
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ESCAPES[character]);

/** `[label](https://…)` or a bare `https://…` — no other scheme is ever linkable. */
function linkPattern() {
  return /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>)]+)/g;
}

/**
 * The href is written quote-free; the sanitiser escapes the rest once, so a
 * query string keeps its `&` instead of being escaped twice.
 */
const hrefOf = (url) => String(url).replace(/"/g, "%22").replace(/'/g, "%27");

export function renderLinkedText(value) {
  const text = String(value ?? "");
  if (!text.trim()) return "";

  const pattern = linkPattern();
  let html = "";
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    html += escapeHtml(text.slice(lastIndex, match.index));

    let url = match[2] || match[3];
    const label = match[1] || url;

    // Sentence-ending punctuation after a bare URL belongs to the sentence, not the link.
    let trailing = "";
    if (!match[2]) {
      const stripped = url.replace(/[.,;:!?]+$/, "");
      trailing = url.slice(stripped.length);
      url = stripped;
    }

    html += `<a href="${hrefOf(url)}">${escapeHtml(label)}</a>${escapeHtml(trailing)}`;
    lastIndex = match.index + match[0].length;
  }

  html += escapeHtml(text.slice(lastIndex));
  html = html.replace(/\r?\n/g, "<br/>");
  return sanitizeRichText(html);
}
