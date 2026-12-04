"use client";

import { CalendarDays } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import GoogleCalendarConnect from "@/components/shared/integrations/GoogleCalendarConnect";
import { addDays, dateKey, itemsOnDay, weekStart } from "@/components/shared/calendar/calendarModel";

/**
 * THIS WEEK — the seven days of the current week, a dot on the busy ones, and
 * the door to the calendar. Choosing a day opens the calendar on that day.
 */
export function WeekCard({ now, items, week, googleCalendar, onOpenCalendar }) {
  const { t, lang } = useI18n();
  const locale = lang === "fr" ? "fr-FR" : "en-US";
  const todayKey = dateKey(now);
  const first = weekStart(now);
  const days = Array.from({ length: 7 }, (_, index) => addDays(first, index));
  return (
    <div className="stf-card">
      <h3>
        <CalendarDays size={16} />
        {t("staffMisc.front.dashboard.thisWeek")}
        <span className="stf-tag b" style={{ marginLeft: "auto" }}>
          {t("staffMisc.front.dashboard.weekShort", { week })}
        </span>
      </h3>
      <div className="stf-week">
        {days.map((day) => {
          const key = dateKey(day);
          const busy = itemsOnDay(items, key).length > 0;
          return (
            <button
              key={key}
              type="button"
              className={`stf-wday${key === todayKey ? " today" : ""}`}
              aria-label={day.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}
              onClick={() => onOpenCalendar(key)}
            >
              <span>{day.toLocaleDateString(locale, { weekday: "short" })}</span>
              <b>{day.getDate()}</b>
              <i className={busy ? "dot" : "dot off"} />
            </button>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
        <button type="button" className="stf-btn" onClick={() => onOpenCalendar(todayKey)}>
          {t("staffMisc.front.dashboard.openCalendar")}
        </button>
        {googleCalendar && (
          <GoogleCalendarConnect
            status={googleCalendar.status}
            syncing={googleCalendar.syncing}
            onConnect={googleCalendar.connect}
            onSync={googleCalendar.syncNow}
            onDisconnect={googleCalendar.disconnect}
          />
        )}
      </div>
    </div>
  );
}
