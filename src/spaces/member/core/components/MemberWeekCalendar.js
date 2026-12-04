"use client";

import { useCallback, useMemo, useState } from "react";
import AppModal from "@/components/ui/AppModal";
import { useI18n } from "@/lib/i18n";
import StaffCalendar from "@/components/shared/calendar/StaffCalendar";
import StaffMiniCalendar from "@/components/shared/calendar/StaffMiniCalendar";
import { WeekCard } from "@/components/shared/calendar/WeekCard";
import { isoWeek, normalizeEvents, parseKey } from "@/components/shared/calendar/calendarModel";
import QuickCreateModal from "@/components/shared/calendar/QuickCreateModal";
import { useGoogleCalendar } from "@/components/shared/integrations/useGoogleCalendar";

const MEETING_TYPES = new Set(["session", "event", "venture_session"]);
const PERSONAL = "personal-";

/** "14:30", "2:30 PM" → [14, 30]; anything else → null. */
function parseTime(value) {
  const match = /(\d{1,2}):(\d{2})\s*([ap]\.?m\.?)?/i.exec(String(value || ""));
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase().charAt(0);
  if (meridiem === "p" && hours < 12) hours += 12;
  if (meridiem === "a" && hours === 12) hours = 0;
  return [hours, minutes];
}

/** A local ISO-like stamp ("2026-12-04T09:30:00"), read back in local time. */
function localStamp(dateKey, [hours, minutes]) {
  const day = parseKey(dateKey);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).toISOString();
}

/**
 * The member agenda (sessions, deadlines, program events, Venture sessions) in
 * the shape the shared calendar reads: meetings carry their start time,
 * deadlines and submissions are milestones.
 */
export function agendaToCalendarEvents(agenda) {
  const events = [];
  for (const entry of agenda || []) {
    if (!entry?.date) continue;
    const date = String(entry.date).slice(0, 10);
    if (MEETING_TYPES.has(entry.type)) {
      const time = parseTime(entry.time);
      events.push({
        id: entry.id,
        source: "session",
        title: entry.title,
        date,
        status: null,
        related_id: entry.relatedId ?? null,
        starts_at: time ? localStamp(date, time) : null,
        location: entry.description || null,
      });
    } else {
      events.push({
        id: entry.id,
        source: "deliverable",
        title: entry.title,
        date,
        status: entry.type === "submission" ? "completed" : "pending",
        related_id: entry.relatedId ?? null,
      });
    }
  }
  return events;
}

/**
 * The member dashboard's calendar, drawn exactly like the staff dashboard's:
 * the week strip, the compact month behind it, and the full calendar behind
 * the "Full calendar" link. The hero's "New" menu sends `formRequest`
 * (`{ id, type }`), which opens the same quick task / meeting form as the staff's.
 *
 * What a member adds here stays on this screen (the member agenda has no
 * personal tasks to write to), as the previous member calendar did.
 */
export default function MemberWeekCalendar({ agenda, formRequest = null }) {
  const { t } = useI18n();
  // Google Calendar sits next to "Open calendar" here, as on the staff dashboard.
  const googleCalendar = useGoogleCalendar({ t });
  const [now] = useState(() => new Date());
  // null | { mode: "mini" | "full", key } — which calendar is open, and on which day.
  const [calendar, setCalendar] = useState(null);
  const [personal, setPersonal] = useState([]);

  const events = useMemo(
    () => [...agendaToCalendarEvents(agenda), ...personal],
    [agenda, personal],
  );
  const items = useMemo(() => normalizeEvents(events), [events]);
  const thisWeek = isoWeek(now);

  const onCreateTask = useCallback(async (form) => {
    const id = `${PERSONAL}${crypto.randomUUID()}`;
    setPersonal((previous) => [
      ...previous,
      { id, source: "task", related_id: id, title: form.title.trim(), date: form.date, status: "pending" },
    ]);
    return { ok: true };
  }, []);

  const onCreateMeeting = useCallback(async (form) => {
    const id = `${PERSONAL}${crypto.randomUUID()}`;
    setPersonal((previous) => [
      ...previous,
      {
        id,
        source: "event",
        related_id: id,
        title: form.title.trim(),
        date: form.date,
        starts_at: localStamp(form.date, parseTime(form.start)),
        ends_at: localStamp(form.date, parseTime(form.end)),
        location: form.place?.trim() || null,
      },
    ]);
    return { ok: true };
  }, []);

  const onSetStatus = useCallback(async (item, status) => {
    setPersonal((previous) =>
      previous.map((event) => (event.id === item.relatedId ? { ...event, status } : event)),
    );
    return { ok: true };
  }, []);

  return (
    <>
      <WeekCard
        now={now}
        items={items}
        week={thisWeek.week}
        googleCalendar={googleCalendar}
        onOpenCalendar={(key) => setCalendar({ mode: "mini", key })}
      />

      <AppModal isOpen={calendar?.mode === "mini"} onClose={() => setCalendar(null)} title={t("staffMisc.front.dashboard.myCalendar")} size="sm">
        <StaffMiniCalendar
          items={items}
          now={now}
          initialKey={calendar?.key}
          onFull={() => setCalendar({ mode: "full" })}
          onOpenItem={() => {}}
        />
      </AppModal>
      <AppModal isOpen={calendar?.mode === "full"} onClose={() => setCalendar(null)} title={t("staffMisc.front.calendar.title")} size="xl">
        {calendar?.mode === "full" && (
          <StaffCalendar
            events={events}
            now={now}
            loading={false}
            onOpenTask={() => {}}
            onSetStatus={onSetStatus}
            onCreateTask={onCreateTask}
            onCreateMeeting={onCreateMeeting}
          />
        )}
      </AppModal>

      <QuickCreateModal request={formRequest} now={now} onCreateTask={onCreateTask} onCreateMeeting={onCreateMeeting} />
    </>
  );
}
