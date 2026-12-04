/**
 * @jest-environment jsdom
 */

/**
 * The investor's dashboard: the member agenda read by the shared calendar, and
 * the investor figures that each open the screen they count.
 */
import { render, screen, fireEvent } from "@testing-library/react";

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));

import InvestorSection from "@/spaces/member/core/components/InvestorSection";
import { agendaToCalendarEvents } from "@/spaces/member/core/components/MemberWeekCalendar";
import { normalizeEvents } from "@/components/shared/calendar/calendarModel";

const t = (key) => key;

describe("agendaToCalendarEvents", () => {
  it("turns sessions into timed meetings and deadlines into milestones", () => {
    const events = agendaToCalendarEvents([
      { id: "session-1", title: "Demo day", date: "2026-12-07", time: "14:30", type: "session" },
      { id: "vsess-2", title: "Coaching", date: "2026-12-08", time: "09:05 AM", type: "venture_session" },
      { id: "deliverable-3", title: "Deck (due)", date: "2026-12-09", time: null, type: "deadline" },
      { id: "deliverable-4", title: "Plan (submitted)", date: "2026-12-10", type: "submission" },
      { id: "nodate", title: "Ignored", type: "event" },
    ]);
    const items = normalizeEvents(events);

    expect(items.map((item) => [item.uid, item.kind, item.key])).toEqual([
      ["session-1", "meeting", "2026-12-07"],
      ["vsess-2", "meeting", "2026-12-08"],
      ["deliverable-3", "milestone", "2026-12-09"],
      ["deliverable-4", "milestone", "2026-12-10"],
    ]);
    expect(items[0].start).toEqual([14, 30]);
    expect(items[1].start).toEqual([9, 5]);
    expect(items[3].status).toBe("completed");
  });

  it("keeps a session without a time as an all-day meeting", () => {
    const [item] = normalizeEvents(
      agendaToCalendarEvents([{ id: "s", title: "Kick-off", date: "2026-12-07", type: "event" }]),
    );
    expect(item.allDay).toBe(true);
  });
});

describe("InvestorSection", () => {
  beforeEach(() => mockPush.mockClear());

  const block = { stats: { total_pipeline: 4, watchlist_count: 2, invested_count: 1 }, recommendations: [] };

  it.each([
    ["member.dashboard.kpi.pipeline", "/member/investor/deal-flow?tab=pipeline"],
    ["member.dashboard.kpi.watchlist", "/member/investor/deal-flow?tab=watchlist"],
    ["member.dashboard.kpi.invested", "/member/investor/portfolio"],
  ])("the %s figure opens %s", (label, href) => {
    render(<InvestorSection block={block} t={t} />);
    fireEvent.click(screen.getByText(label).closest("button"));
    expect(mockPush).toHaveBeenCalledWith(href);
  });

  it("no longer lists the portfolio / diligence / profile links", () => {
    render(<InvestorSection block={block} t={t} />);
    expect(screen.queryByText("member.dashboard.section.investor.portfolio")).toBeNull();
    expect(screen.queryByText("member.dashboard.section.investor.diligence")).toBeNull();
    expect(screen.queryByText("member.dashboard.section.investor.profile")).toBeNull();
  });
});
