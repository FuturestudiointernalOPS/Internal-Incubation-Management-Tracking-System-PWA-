/**
 * The Gantt window for one zoom: a day split into hours, a week from Monday to
 * Sunday, or a month split into its four weeks. `shift` moves the window by that
 * many days, weeks or months from today. Pure: it reads only its arguments.
 */
export function ganttWindow({ zoom, shift, now, lang, t }) {
  const locale = lang === "fr" ? "fr-FR" : "en-GB";
  const DAY_MS = 86400000;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  let winStart;
  let winEnd;
  let columns;
  if (zoom === "day") {
    winStart = new Date(today);
    winStart.setDate(winStart.getDate() + shift);
    winEnd = new Date(winStart);
    winEnd.setDate(winEnd.getDate() + 1);
    columns = Array.from({ length: 24 }, (_, hour) => ({
      key: hour,
      label: `${String(hour).padStart(2, "0")}h`,
      from: new Date(winStart.getTime() + hour * 3600000),
    }));
  } else if (zoom === "week") {
    winStart = new Date(today);
    winStart.setDate(winStart.getDate() - ((winStart.getDay() + 6) % 7) + shift * 7);
    winEnd = new Date(winStart);
    winEnd.setDate(winEnd.getDate() + 7);
    columns = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(winStart);
      day.setDate(day.getDate() + index);
      return {
        key: index,
        label: day.toLocaleDateString(locale, { weekday: "short", day: "numeric" }),
        from: day,
      };
    });
  } else {
    winStart = new Date(today.getFullYear(), today.getMonth() + shift, 1);
    winEnd = new Date(winStart.getFullYear(), winStart.getMonth() + 1, 1);
    const lastDay = new Date(winEnd.getTime() - DAY_MS).getDate();
    // Four weeks: 1–7, 8–14, 15–21, and 22 to the end of the month.
    columns = [1, 8, 15, 22].map((first, index) => ({
      key: index,
      label: `${t("venture.timeline.weekOfMonth", { n: index + 1 })} · ${first}–${index === 3 ? lastDay : first + 6}`,
      from: new Date(winStart.getFullYear(), winStart.getMonth(), first),
    }));
  }
  const winStartMs = winStart.getTime();
  const spanMs = winEnd.getTime() - winStartMs;
  const columnLeft = (column) => ((column.from.getTime() - winStartMs) / spanMs) * 100;
  const windowLabel =
    zoom === "day"
      ? winStart.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })
      : zoom === "week"
        ? `${winStart.toLocaleDateString(locale, { day: "numeric", month: "short" })} – ${new Date(winEnd.getTime() - DAY_MS).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" })}`
        : winStart.toLocaleDateString(locale, { month: "long", year: "numeric" });

  // A date-only value ("2027-01-08") is a whole local day: it starts at local
  // midnight, and as an end it runs to the end of that day.
  const toMs = (value, asEnd = false) => {
    if (!value) return null;
    const text = String(value);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(text)
      ? new Date(`${text}T00:00:00`)
      : new Date(value);
    const ms = date.getTime();
    if (!Number.isFinite(ms)) return null;
    return asEnd && text.length <= 10 ? ms + DAY_MS : ms;
  };
  // Where a row's bar sits inside the window, in percent; null when it falls outside.
  const barFor = (row) => {
    const startMs = toMs(row.start_date);
    if (startMs == null) return null;
    const endMs = Math.max(toMs(row.end_date, true) ?? startMs + DAY_MS, startMs);
    if (endMs <= winStartMs || startMs >= winStartMs + spanMs) return null;
    const left = Math.max(0, ((startMs - winStartMs) / spanMs) * 100);
    const right = Math.min(100, ((endMs - winStartMs) / spanMs) * 100);
    return { left, width: Math.max(right - left, 1) };
  };

  return { locale, DAY_MS, columns, columnLeft, windowLabel, toMs, barFor };
}
