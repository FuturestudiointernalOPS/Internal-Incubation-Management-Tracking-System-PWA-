"use client";

import React, { useState } from "react";
import { useI18n } from "@/lib/i18n";

/**
 * Staff Venture workspace — coach-tinted session row (Vinance 3, item 1).
 *
 * Renders one session from GET /api/ventures/[id]/sessions with the pieces a
 * coach cares about:
 *   • "Coached by you" badge — the current viewer is the session's coach
 *     (coach_contact_id === myCid, falling back to a coach-name match when
 *     the row carries no resolved platform contact id).
 *   • Operational context line — the Journey stage · milestone · task this
 *     session was created for. The sessions list payload only carries the
 *     soft ids (journey_stage_id / milestone_ref / task_id), so titles are
 *     resolved from title maps the page already fetched (journey read +
 *     tasks list). Unresolvable ids degrade gracefully: milestone soft refs
 *     that are plain text are shown as-is, UUID ids and unknown task ids are
 *     shown raw ("Task: <id>") so the reference is never silently dropped.
 *   • "Session report" expandable — fetches the session detail via POST
 *     get_session on open, lists the existing session notes (getSession
 *     returns them as `notes`), and appends a coach report note via POST
 *     add_note with note_type "coach_feedback", then refreshes the detail.
 *
 * Pure display + append: nothing here edits the session itself.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isCoachedByViewer(session, myCid, myName) {
  const contactId = session.coach_contact_id;
  if (contactId !== null && contactId !== undefined && String(contactId).trim() !== "") {
    return !!(myCid && String(contactId) === String(myCid));
  }
  // Rows without a resolved platform contact (legacy catalog coach): match by
  // the coach display name the payload carries.
  const coach = String(session.coach_name || session.advisor_name || "").trim().toLowerCase();
  return !!(myName && coach && coach === String(myName).trim().toLowerCase());
}

/** When the session is, written in the session's own time zone. */
function sessionWhen(session, lang, now) {
  const start = new Date(session.start_utc || session.start_time || "");
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(session.end_utc || session.end_time || "");
  const locale = lang || "en";
  const format = (date, options) => {
    try {
      return new Intl.DateTimeFormat(locale, { ...options, timeZone: session.timezone || undefined }).format(date);
    } catch (_) {
      return new Intl.DateTimeFormat(locale, options).format(date);
    }
  };
  const day = format(start, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const clock = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
  const time = Number.isNaN(end.getTime())
    ? format(start, clock)
    : `${format(start, clock)}–${format(end, clock)}`;
  const sameDay = { year: "numeric", month: "numeric", day: "numeric" };
  let state = start.getTime() > now ? "upcoming" : "past";
  if (format(start, sameDay) === format(new Date(now), sameDay)) state = "today";
  if (session.status === "cancelled") state = "cancelled";
  return { label: `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${time}`, state };
}

export default function CoachSessionPanel({
  session,
  ventureId,
  myCid,
  myName,
  stageNameById = {},
  milestoneTitleById = {},
  taskTitleById = {},
}) {
  const { t, lang } = useI18n();
  const [now] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const mine = isCoachedByViewer(session, myCid, myName);

  const loadDetail = async (force = false) => {
    if (!force && (detail || loading)) return;
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/ventures/${ventureId}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_session", session_id: session.id }),
      });
      const payload = await res.json();
      if (payload.success && payload.session) setDetail(payload.session);
      else setLoadError(true);
    } catch (_) {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !detail) loadDetail();
  };

  const addNote = async () => {
    const content = noteText.trim();
    if (!content || !detail || saving) return;
    setSaving(true);
    setSaveError(false);
    try {
      const res = await fetch(`/api/ventures/${ventureId}/sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_note",
          session_id: detail.id,
          note_type: "coach_feedback",
          content,
        }),
      });
      const payload = await res.json();
      if (payload.success) {
        setNoteText("");
        await loadDetail(true);
      } else {
        setSaveError(true);
      }
    } catch (_) {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  // Operational context this session was created with. The list payload only
  // guarantees the soft refs; we never invent names that are not available.
  const contextParts = [];
  if (session.journey_stage_id != null && session.journey_stage_id !== "") {
    const stage = stageNameById[String(session.journey_stage_id)];
    if (stage) contextParts.push(stage);
  }
  if (session.milestone_ref != null && session.milestone_ref !== "") {
    const ref = String(session.milestone_ref);
    if (milestoneTitleById[ref]) contextParts.push(milestoneTitleById[ref]);
    else if (!UUID_RE.test(ref)) contextParts.push(session.milestone_ref);
  }
  if (session.task_id != null && session.task_id !== "") {
    const taskKey = String(session.task_id);
    contextParts.push(
      taskTitleById[taskKey]
        ? taskTitleById[taskKey]
        : `${t("venture.coach.contextTask")}: ${session.task_id}`,
    );
  }
  const contextLine = contextParts.length ? contextParts.join(" · ") : null;

  const notes = detail?.notes || [];
  const noteCount = (detail?.notes || session.notes || []).length;
  const when = sessionWhen(session, lang, now);
  const facts = [
    session.advisor_name || session.title || "Session",
    t(session.schedule_id ? "venture.coach.recurring" : "venture.coach.oneOff"),
    session.created_by_name ? t("venture.coach.createdBy", { name: session.created_by_name }) : null,
  ].filter(Boolean);

  return (
    <div className="p-2.5 rounded-lg border border-[var(--border-primary)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {when && (
            <p className="text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--text-primary)]">{when.label}</span>
              {` · ${t(`venture.coach.when.${when.state}`)}`}
            </p>
          )}
          {mine && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 text-[8px] font-black uppercase tracking-widest">
              {t("venture.coach.mySessionsBadge")}
            </span>
          )}
        </div>
        <p className="text-[11px] text-[var(--text-secondary)]">{facts.join(" · ")}</p>
        {contextLine && (
          <p className="text-[9px] text-slate-500 mt-1 truncate" title={contextLine}>
            {contextLine}
          </p>
        )}
      </div>

      <details
        open={open}
        className="mt-1.5"
      >
        <summary
          onClick={(event) => {
            event.preventDefault();
            toggle();
          }}
          className="cursor-pointer list-none select-none text-[11px] text-[var(--text-secondary)]"
        >
          {noteCount === 0 ? t("venture.coach.noNotes") : t("venture.coach.noteCount", { count: noteCount })}
          {" · "}
          <span className="text-[9px] font-black uppercase tracking-widest hover:text-[var(--text-primary)] transition-colors">
            {t("venture.coach.reportAction")}
          </span>
        </summary>

        <div className="mt-2 pt-2 border-t border-[var(--border-primary)] space-y-2">
          {loading ? (
            <p className="text-[10px] text-slate-500">{t("common.loading")}</p>
          ) : loadError ? (
            <p className="text-[10px] text-rose-400">
              {t("venture.coach.reportLoadError")}
            </p>
          ) : detail ? (
            <>
              <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
                {t("venture.coach.reportNotes")} ({notes.length})
              </p>
              {notes.length === 0 ? (
                <p className="text-[10px] text-slate-500">
                  {t("venture.coach.reportEmpty")}
                </p>
              ) : (
                <div className="space-y-1.5">
                  {notes.map((note) => (
                    <div key={note.id} className="p-2 rounded-lg bg-tertiary">
                      <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
                        {note.content}
                      </p>
                      <p className="text-[9px] text-slate-500 mt-1">
                        {note.author_name ? `${note.author_name} · ` : ""}
                        {note.created_at ? new Date(note.created_at).toLocaleString() : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              {saveError && (
                <p className="text-[10px] text-rose-400">
                  {t("venture.coach.reportSaveError")}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  value={noteText}
                  onChange={(event) => setNoteText(event.target.value)}
                  placeholder={t("venture.coach.reportPlaceholder")}
                  className="flex-1 min-w-0 bg-primary border border-[var(--border-primary)] rounded-lg px-2.5 py-1.5 text-[10px] text-[var(--text-primary)] placeholder:text-slate-500 outline-none focus:border-brand-orange/50"
                />
                <button
                  onClick={addNote}
                  disabled={!noteText.trim() || saving}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-[var(--brand-orange)] text-black text-[8px] font-black uppercase tracking-widest disabled:opacity-30 hover:brightness-110 transition-all"
                >
                  {t("venture.coach.reportSave")}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </details>
    </div>
  );
}
