import {
  Activity, BarChart3, BookOpen, Building2, Calendar, CheckCircle2, ClipboardCheck,
  FileText, FolderOpen, History, Landmark, Presentation, Rocket, Route, ShieldCheck,
  StickyNote, TrendingUp, UserCheck, Users, Wand2,
} from "lucide-react";

/**
 * THE VENTURE'S DESTINATIONS, GROUPED.
 *
 * The bar used to carry all 23 views as 23 equal tabs over two rows that
 * scrolled sideways: Dashboard and Edit had the same weight, the end of each row
 * was invisible, and the three doors that all say "documents" (Data Room, Data
 * bank, Document types) sat far apart with nothing to say they were related.
 *
 * Here each group is ONE entry in a single row, and the group is what makes the
 * kinship visible. Nothing was dropped — every `tab` key the address contract
 * knows is still in this list, so `?tab=…` keeps working and no view became
 * unreachable (pinned by venture-hub-nav.test.js).
 *
 * `dashboard` stands alone on purpose: it is the one destination opened on every
 * visit, and a menu for a single item is a menu too many.
 */
export const NAV_GROUPS = [
  {
    key: "dashboard",
    label: "vadmin.detail.dashboard",
    icon: Rocket,
    tab: "dashboard",
    // The hub's own address carries no ?tab, so the empty string is this tab too.
    matches: ["dashboard", ""],
  },
  {
    key: "work",
    label: "vadmin.detail.groupWork",
    icon: Route,
    items: [
      { key: "journey", label: "vadmin.detail.journeyTab", icon: Route },
      { key: "tasks", label: "vadmin.detail.tasks", icon: CheckCircle2 },
      { key: "sessions", label: "vadmin.detail.sessions", icon: Calendar },
    ],
  },
  {
    key: "documents",
    label: "vadmin.detail.groupDocuments",
    icon: FolderOpen,
    items: [
      { key: "dataRoom", label: "dataRoom.title", icon: FolderOpen },
      { key: "verification", label: "vadmin.detail.verification", icon: ShieldCheck },
      { key: "document-types", label: "vadmin.detail.documentTypes", icon: FileText },
    ],
  },
  {
    key: "funding",
    label: "vadmin.detail.groupFunding",
    icon: TrendingUp,
    items: [
      { key: "investment", label: "vadmin.detail.investmentReadiness", icon: TrendingUp },
      { key: "investors", label: "vadmin.detail.investors", icon: Landmark },
      { key: "fundraising", label: "vadmin.detail.fundraising", icon: TrendingUp },
    ],
  },
  {
    key: "reporting",
    label: "vadmin.detail.groupReporting",
    icon: ClipboardCheck,
    items: [
      { key: "reports", label: "vadmin.detail.reports", icon: FileText },
      { key: "reporting", label: "vadmin.detail.reporting", icon: ClipboardCheck },
      { key: "analytics", label: "vadmin.detail.analytics", icon: BarChart3 },
    ],
  },
  {
    key: "people",
    label: "vadmin.detail.groupPeople",
    icon: Users,
    items: [
      // `founders` is the address the Staff menu still sends to; it is the Team
      // view, so the group lights up for it too.
      { key: "team", label: "vadmin.detail.team", icon: Users, matches: ["team", "founders"] },
      { key: "coaches", label: "vadmin.detail.coaches", icon: UserCheck },
      { key: "permissions", label: "vadmin.detail.permissions", icon: Users },
    ],
  },
  {
    key: "record",
    label: "vadmin.detail.groupRecord",
    icon: Building2,
    items: [
      { key: "profile", label: "vadmin.detail.profile", icon: Building2, matches: ["profile", "overview"] },
      { key: "activity", label: "vadmin.detail.activity", icon: Activity },
      { key: "notes", label: "vadmin.detail.notes", icon: StickyNote },
      { key: "feedback", label: "vadmin.detail.feedback", icon: Presentation },
      { key: "knowledge", label: "vadmin.detail.knowledge", icon: BookOpen },
      { key: "history", label: "vadmin.detail.history", icon: History },
      { key: "edit", label: "vadmin.detail.edit", icon: Wand2 },
    ],
  },
];

/** The tab keys one entry answers for — its own, plus any alias it declares. */
export const keysOf = (entry) => entry.matches || [entry.key];

/** Every tab key the bar can reach, groups flattened. Used by the tests. */
export const ALL_TAB_KEYS = NAV_GROUPS.flatMap((group) =>
  group.items ? group.items.flatMap(keysOf) : keysOf(group),
);
