"use client";

import { Copy, Link as LinkIcon, Paperclip, X } from "lucide-react";

/**
 * The resource links attached to one task, as removable chips.
 *
 * Renders nothing when the task has no resources, so it never adds a node to
 * the row's own DOM.
 */
export default function TaskRowResources({
  task,
  notify,
  readOnly,
  handleDeleteResource,
  t,
}) {
  if (!task.resources || task.resources.length === 0) return null;
  return (
    <div className="tk-chips">
      {task.resources.map((resource) => (
        <span key={resource.id} className="tk-chip">
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="tk-chip-link"
          >
            {resource.type === "file" ? (
              <Paperclip aria-hidden="true" />
            ) : (
              <LinkIcon aria-hidden="true" />
            )}
            <span>{resource.name || resource.url}</span>
          </a>
          <button
            type="button"
            className="tk-chip-btn"
            onClick={() => {
              navigator.clipboard.writeText(resource.url);
              notify("info", t("staff.weekly.card.urlCopied"));
            }}
            title={t("staff.weekly.card.copyUrl")}
            aria-label={t("staff.weekly.card.copyUrl")}
          >
            <Copy aria-hidden="true" />
          </button>
          {!readOnly && (
            <button
              type="button"
              className="tk-chip-btn danger"
              onClick={() => handleDeleteResource(resource.id)}
              title={t("staff.weekly.card.removeResource")}
              aria-label={t("staff.weekly.card.removeResource")}
            >
              <X aria-hidden="true" />
            </button>
          )}
        </span>
      ))}
    </div>
  );
}
