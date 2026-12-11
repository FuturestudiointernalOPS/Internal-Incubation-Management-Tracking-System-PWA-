# ImpactOS Design System — Developer Guide

The super-admin White Label section at `/admin/white-label` uses the shared hero,
KPI, table, modal, select and confirmation components. Its client detail provides
configuration/contract, branding, membership, supervision and audit tabs. It
does not render a second dashboard shell. All labels are available in English
and French. Client metadata is distinct from CRM companies and operational data.
Invitations are prepared explicitly as private, single-use setup links (or an
ordinary login link for an activated account); no email is sent automatically.
An active contract with a signature date is required before activating a client.
Module periods follow the saved contract dates. Ended contracts, closed clients
and ended memberships retain history. Reads and writes use private responses;
configuration revisions reject stale saves. A current personal read mandate is
still required to view client programmes, including for the platform owner.
The additive client-profile migration must be installed before using the section.

Client home cards and sidebar links show only modules in the authenticated
organisation context's `modules` list (organisation entitlement AND member
capability). There are no disabled-module promotional cards. Direct module URLs
are refused by the portal before mounting the module view; the existing API
services independently recheck module activation and capabilities. Organisation
module configuration remains an operator action, not a client branding permission.
The staging operator script `scripts/white-label/configure-staging-modules.mjs`
supports any non-empty combination of programs/lms/venture and retains existing
roles, content, date windows and audit history.

`OrganizationPortalHeader` renders the client portal's vertical navigation at
desktop widths, with the organisation identity above the module links and profile
and settings below. Branding and workspace switching are grouped under the native
Settings disclosure. Below 1024px, a labelled menu button expands the same vertical
links in normal flow. `organization-sidebar.module.css` offsets the client content
only when its sidebar is present, so organisation selection keeps its centred form.
The client profile also retains this navigation when an active context exists.

The client portal has a top toolbar with a compact FR/EN toggle and a theme icon
opening dark/light/system choices, using existing i18n and ThemeProvider preferences.
Theme choices close on selection, outside pointer interaction or Escape. The
toolbar is fixed beside the desktop sidebar and remains available on mobile.
Logout stays in the sidebar and uses the existing
session revocation endpoint, clears response and identity caches after success,
and retains only the language and theme preferences in local storage. Failed
logout remains visible with a retryable inline message. Preview mode omits logout.

The neutral workspace hub lists client organisations from the private organisation
context endpoint, separately from internal assignments. Client-only sign-ins open
`/o/select`; `/o/profile` displays the current user's basic profile through the
existing self-profile API without loading the participant dashboard shell. The
client header links to this read-only profile. Neither link grants internal roles.

The separate client entry at `/o/select` and `/o/[organizationCode]` uses
`OrganizationProgramPortal` from `components/ui/`. Its `OrganizationLmsPortal`
and `OrganizationVenturePortal` views reuse the shared cards, inputs, selects,
hero and status components without the internal dashboard shell. Requests use
`useApi(..., { cache: false })` to avoid the shared SWR cache. Changing
organisation reloads the portal; other tabs invalidate their view on the storage
signal, window focus or restored browser pages. Organisation IDs in request
headers are freshness preconditions only, never access authority.

The client LMS catalogue and own-learning view include search and course
thumbnails. An enrolled learner can open `/o/[organizationCode]/lms/[courseId]`
to view course sections, lesson content/video and read-only progress; the
course-content endpoint independently verifies the current organisation,
learner capability, active enrollment and course ownership or licence. The
client Venture view searches only the server-returned assigned ventures and
opens a read-only details dialog. Both remain disabled until client activation
and staging isolation validation are approved.

For visual review without staging credentials, local development supports
`?preview=1` on the client portal pages (for example
`/o/alpha/lms?preview=1` and `/o/alpha/venture?preview=1`). This renders
translated, fictitious sample content without calling client APIs. The preview
is explicitly enabled only in development; it does not provision an account or
enable access in staging or production.

The client Programme workspace also uses `OrganizationProgramWorkspace`,
`OrganizationProgramEditor`, `OrganizationProgramEnrollments` and
`OrganizationProgramSessions` from `components/ui/`. They reuse the shared modal,
form, card, badge and button kit, with translated labels and no internal shell.
Buttons reflect server-provided capabilities; the server independently authorises
all operations. Mutation bodies include current record revisions. Closing records
uses `useDialogs()` and explains that history becomes read-only. Session form
inputs explicitly use UTC; displayed timestamps use the viewer's browser timezone.
All client reads bypass shared response caches. Errors remain inline and cannot
fall back to an internal API. Account provisioning and full browser validation
remain outside this local Programme increment.

## 1. Theme Architecture

ImpactOS uses a **CSS custom property (variable) system** with a `data-theme` attribute on `<html>`.

- **Light mode**: `:root` (default)
- **Dark mode**: `:root[data-theme='dark']`

Theme is:
1. Set **before React hydrates** via an inline `<script>` in `src/app/layout.js`
2. Managed at runtime by `<ThemeProvider>` from `src/lib/ThemeProvider.js`
3. Persisted in `localStorage` under key `impactos_theme`

### Theme Hook

```jsx
import { useTheme } from "@/lib/ThemeProvider";

function MyComponent() {
  const { theme, toggleTheme, setTheme, mounted } = useTheme();
  // theme: "dark" | "light"
  // toggleTheme: () => void
  // setTheme: (theme: "dark" | "light") => void
}
```

---

## 2. Available Design Tokens

### Backgrounds & Surfaces

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `--bg-primary` | `#F3F5F8` | `#060A14` | Page background |
| `--surface-1` | `#FFFFFF` | `#111A2C` | Cards, modals, tables |
| `--surface-2` | `#F8FAFC` | `#1C2638` | Hover states, table headers |
| `--surface-3` | `#F1F5F9` | `#2B3649` | Subtle backgrounds, disabled |

**Tailwind classes**: `bg-surface-1`, `bg-surface-2`, `bg-surface-3`

### Text

| Token | Light | Dark | WCAG | Usage |
|-------|-------|------|------|-------|
| `--text-primary` | `#0F172A` | `#F8FAFC` | ✅ | Headings, body text |
| `--text-secondary` | `#475569` | `#94A3B8` | ✅ AA | Labels, metadata, captions |
| `--text-tertiary` | `#94A3B8` | `#64748B` | — | Placeholders, disabled text |

**Tailwind utility classes**: `text-muted` (secondary), `.text-tertiary`

### Borders

| Token | Light | Dark |
|-------|-------|------|
| `--border-primary` | `#E2E8F0` | `#334155` |
| `--border-secondary` | `#F1F5F9` | `#243044` |

**Tailwind utility class**: `.border-soft`

### Brand & Accent

| Token | Value |
|-------|-------|
| `--brand-orange` | `#FF6600` |
| `--brand-blue` | `#0066FF` |
| `--accent` | `var(--brand-orange)` |

### Transparent theme colours (opacity modifiers)

Tailwind 3 **cannot** apply an opacity modifier to a bare CSS variable:
`bg-[var(--brand-orange)]/10` or `border-[var(--border-primary)]/50` generate
**no CSS at all** — the class is silently dropped. Use the named colours from
`tailwind.config.js` instead:

| Want | Write |
|------|-------|
| Brand orange at 10 % | `bg-brand-orange/10` (also `border-`, `ring-`, `text-`…) |
| Theme border at 50 % | `border-divider/50` (follows light/dark via `--border-primary-rgb`) |

A solid colour with no opacity keeps the variable form: `bg-[var(--brand-orange)]`.

### Status text in light mode

Status colours are written with Tailwind's 400/500 shades (`text-emerald-400`,
`text-rose-500`…), which are tuned for dark surfaces. `globals.css` maps them to
the 700 shade of the same hue in light mode, so they stay readable on white.
Nothing to do in components — but do not hardcode a dark background
(`bg-[#0f172a]`) behind them: use `bg-surface-1` / `bg-[var(--surface-1)]`.

### Chart Colors

| Token | Light | Dark |
|-------|-------|------|
| `--chart-primary` | `#FF6600` | `#FF6600` |
| `--chart-success` | `#10B981` | `#34D399` |
| `--chart-danger` | `#EF4444` | `#F87171` |
| `--chart-warning` | `#F59E0B` | `#FBBF24` |
| `--chart-info` | `#6366F1` | `#818CF8` |

### Semantic Status Colors (Keep as-is — not themed)

These are status indicators and should remain the same color in both themes:

- **Success**: `text-emerald-500`, `bg-emerald-500/10`
- **Danger**: `text-rose-500`, `bg-rose-500/10`
- **Warning**: `text-amber-500`, `bg-amber-500/10`
- **Info**: `text-indigo-500`, `bg-indigo-500/10`

### Text Styles (Canonical Type Scale)

ImpactOS uses a **fixed type scale per text role** — the same classes everywhere,
in every dashboard, all roles. Colors may only use theme tokens or semantic
status colors; font/weight/size/tracking/case are fixed per role below.

| Role | Canonical classes | Example use |
|---|---|---|
| Page title | `text-2xl md:text-3xl font-black uppercase tracking-tighter text-[var(--text-primary)]` | `<h1>` of each dashboard |
| Section title | `text-sm font-black uppercase tracking-tight text-[var(--text-primary)]` | SectionHeader titles (A, B, C…) |
| Card / widget title | `text-[11px] font-bold uppercase tracking-wide text-[var(--text-primary)]` | Card headers (accent color allowed) |
| Stat value | `text-2xl font-black tracking-tight text-[var(--text-primary)]` | KPI numbers (semantic color allowed) |
| Label (uppercase caption) | `text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]` | Caption above a value/date |
| Meta / byline | `text-[10px] font-medium text-[var(--text-secondary)]` | Subtitles, dates, author lines |
| List item title | `text-[11px] font-bold uppercase tracking-wide text-[var(--text-primary)]` | Feed rows, program rows |
| Table header cell | `text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]` | `<th>` |
| Table cell value | `text-sm font-bold text-[var(--text-primary)]` | Numbers in table cells (semantic color allowed) |
| Body text | `text-sm text-[var(--text-secondary)]` | Paragraphs, descriptions |
| Chip / badge label | `text-[10px] font-bold uppercase` | Status pills (semantic bg/text allowed) |
| Inline action | `text-[10px] font-bold uppercase tracking-wide` | "View all" links (accent color allowed) |
| Drawer / modal title | `text-lg font-black text-[var(--text-primary)] tracking-tight` | Modal/drawer headings |

**Rules**

- No `text-slate-*`, `text-gray-*`, `text-white`/`text-black` for content text (icons on colored buttons are the only exception).
- No `italic` on content text.
- `font-black` is reserved for titles and stat values; everything else is `font-bold` or `font-medium`.
- Keep uppercase only through the class strings above (labels/titles); body text stays sentence case.
- If a role is missing here, add it to this table instead of inventing a new combination.

### Radii & Transitions

| Token | Value |
|-------|-------|
| `--radius-sm` | `0.375rem` |
| `--radius-md` | `0.75rem` |
| `--radius-lg` | `1rem` |
| `--transition-fast` | `150ms` |

**Tailwind class**: `rounded-[var(--radius-md)]`

---

## 3. Reusable Components

All located in `src/components/ui/`. Import them directly:

```jsx
// Layout
import AppCard from "@/components/ui/AppCard";
import AppLinkCard from "@/components/ui/AppLinkCard"; // dashboard card that opens its page — only once it exists
import AppButton from "@/components/ui/AppButton";
import InstallAppButton from "@/components/ui/InstallAppButton"; // "download the app": the browser install prompt, or the manual steps when it is unavailable
import AppModal from "@/components/ui/AppModal";
import AppDrawer from "@/components/ui/AppDrawer";      // right-side panel: review a change beside the row it talks about
import AppMenu from "@/components/ui/AppMenu";
import AppSplitMenu from "@/components/ui/AppSplitMenu"; // split action button — the action on show, a chevron for the others
import AppTabs from "@/components/ui/AppTabs";

// Forms
import AppInput from "@/components/ui/AppInput";
import AppTextarea from "@/components/ui/AppTextarea";
import AppSelect from "@/components/ui/AppSelect";
import AppCountrySelect from "@/components/ui/AppCountrySelect"; // single-choice country dropdown (ISO code stored, flag + localized name shown)
import InfoHint from "@/components/ui/InfoHint";   // the (i) beside a label; AppInput and AppSelect take a `hint` prop

// Data Display
import AppTable from "@/components/ui/AppTable";
import AppBadge from "@/components/ui/AppBadge";
import AppStatusBadge from "@/components/ui/AppStatusBadge";
import AppEmptyState from "@/components/ui/AppEmptyState";
import AppPagination from "@/components/ui/AppPagination";
import AppPdfPreview from "@/components/ui/AppPdfPreview";
import AppImage from "@/components/ui/AppImage";     // EVERY image — the one place a plain <img> is allowed
import UserAvatar from "@/components/ui/UserAvatar"; // a person's photo, or their initial when there is none
import ResultDelayEditor from "@/components/ui/ResultDelayEditor"; // Scheduled send: a switch + hours and minutes

// Feedback
import GlobalToast from "@/components/ui/GlobalToast";      // the toast host, mounted by the section layouts
import { notify } from "@/lib/notify";                      // raise one: notify("success" | "error" | "info" | "warning", t("…"))
import { DialogProvider, useDialogs } from "@/components/ui/DialogProvider";
import { Skeleton, TableSkeleton } from "@/components/ui/Skeleton";
```

### Usage Examples

```jsx
// Card
<AppCard padding="lg" hover>
  <h2>Content</h2>
</AppCard>

// Dashboard card with a gated redirect: a link (+ ↗) when the page is ready,
// otherwise a short nudge on click and no navigation. Keep the flags in one
// map per dashboard, e.g. CARD_LINKS in app/admin/investors/dashboard/page.js.
<AppLinkCard padding="md" isDeveloped redirectTo="/admin/investors?status=approved">
  <p>{value}</p>
</AppLinkCard>
<AppLinkCard padding="md" isDeveloped={false}>…</AppLinkCard>

// Input with icon
<AppInput
  label="Email"
  icon={Mail}
  placeholder="user@example.com"
  error={validationError}
/>

// Select — same label/error contract as AppInput
// (both associate the label with the field and announce `error` to screen
// readers via aria-invalid + aria-describedby)
<AppSelect
  label="Role"
  options={roles}
  value={role}
  onChange={(event) => setRole(event.target.value)}
  error={roleError}
/>

// Button
<AppButton variant="primary" size="lg" icon={Plus} onClick={handleCreate}>
  Create Program
</AppButton>

// Table
<AppTable
  columns={[
    { key: "name", label: "Name" },
    { key: "status", label: "Status", render: (val) => <AppStatusBadge status={val} /> },
  ]}
  data={items}
  onRowClick={(row) => router.push(`/item/${row.id}`)}
/>

// Modal
<AppModal isOpen={showModal} onClose={() => setShowModal(false)} title="Confirm Action" size="md">
  <p>Are you sure?</p>
</AppModal>

// Drawer (right side — the table it talks about stays visible beside it)
<AppDrawer
  isOpen={open}
  onClose={() => setOpen(false)}
  title={t("…drawerTitle")}
  footer={<><AppButton variant="primary" onClick={confirm}>…</AppButton><AppButton onClick={close}>…</AppButton></>}
>
  …body…
</AppDrawer>

// Badge
<AppBadge variant="success" dot>Active</AppBadge>

// Status Badge (uses shared STATUS_CONFIG — 3 variants)
<AppStatusBadge status="in_progress" />              {/* pill */}
<AppStatusBadge status="blocked" variant="dot" />    {/* dot indicator */}
<AppStatusBadge status="completed" variant="minimal" /> {/* text-only */}

// Tabs (underline and pill variants)
<AppTabs
  tabs={[
    { id: "feed", label: "Feed", icon: Activity },
    { id: "monthly", label: "Monthly", count: 3 },
  ]}
  activeTab={activeTab}
  onTabChange={setActiveTab}
/>

// Pagination (compact and full variants)
<AppPagination
  currentPage={page}
  totalPages={Math.ceil(items.length / PAGE_SIZE)}
  onPageChange={setPage}
  compact
/>

// Empty State
<AppEmptyState
  title="No tasks this week"
  description="Create a new task to get started"
  icon={ListTodo}
  action={<AppButton variant="primary">Create</AppButton>}
/>

// PDF Preview (read-only — loads on demand, releases the previous document)
<AppPdfPreview
  requestKey={submissionId}                 // new value = load that document
  loadPdf={() => fetchResultPdf(submissionId)} // returns a Blob, may reject
  title="Result preview"
  loadingLabel="Building the preview…"
  errorLabel="Preview unavailable"
/>

// Scheduled send — "send the report X hours Y minutes after the submission".
// The value is ONE number of MINUTES (0 = manual); the two inputs only split
// it for display. All wording comes from the caller, so each screen keeps its
// own translation keys.
<ResultDelayEditor
  title={t("…resultDelayTitle")}
  description={t("…resultDelayDesc")}
  hoursLabel={t("…resultDelayUnitHours")}
  minutesLabel={t("…resultDelayUnitMinutes")}
  footnote={t("…resultDelayManual")}
  value={delayMinutes}          // undefined/0 = not scheduled
  onChange={setDelayMinutes}    // → total minutes
/>

// In-app dialogs (confirm / prompt / notice) — the ONLY way to ask the user to
// confirm, type a value or acknowledge something. `DialogProvider` is mounted
// once for the whole app (src/app/layout.js); ask for a dialog anywhere below:
const { confirm, prompt, alert } = useDialogs();

if (!(await confirm({ message: t("lms.confirm.deleteLesson"), tone: "danger" }))) return;
const name = await prompt({ message: t("…"), defaultValue: current });   // string | null
await alert({ message: t("…") });
```

`confirm` resolves to a boolean, `prompt` to the entered text (or `null` when dismissed)
and `alert` once acknowledged — nothing resolves before the person answers. Options:
`message` (required), `title`, `hint`, `tone: "danger"` for destructive actions,
`confirmLabel`, `cancelLabel`, and for prompts `defaultValue`, `placeholder`,
`inputLabel`, `inputType`, `required` (default `true`), `validate`.
A `message` containing `"\n"` renders the part after the break as a quieter hint line.

Never use `window.confirm`, `window.prompt` or `window.alert`: they ignore the theme
and freeze the tab.

---

## 4. Rules — Do This, Not That

### 🟢 DO

| Rule | Example |
|------|---------|
| Use CSS variables for all colors | `color: "var(--text-primary)"` or `text-[var(--text-primary)]` |
| Use background/surface tokens | `var(--surface-1)`, `bg-surface-1` |
| Use text tokens for hierarchy | `--text-primary` (body), `--text-secondary` (labels), `--text-tertiary` (placeholders) |
| Use chart tokens for data viz | `var(--chart-success)`, `var(--chart-danger)` |
| Use `useTheme()` hook for theme toggling | `const { toggleTheme } = useTheme()` |
| Use reusable components | `AppCard`, `AppInput`, `AppButton`, `AppTable`, etc. |
| Use semantic colors for status only | `text-emerald-500` on success badges, `text-rose-500` on errors |

### 🔴 DON'T

| Rule | Example of what to avoid |
|------|--------------------------|
| Don't use hardcoded hex colors in JSX | ❌ `#fff`, `#0a0a1a`, `#f1f5f9`, `#94a3b8` |
| Don't use Tailwind slate colors for text | ❌ `text-slate-500`, `text-slate-400`, `text-slate-600` |
| Don't use Tailwind white/black for theme | ❌ `text-white`, `bg-white/5`, `text-black` (except brand buttons) |
| Don't hardcode `data-theme` directly | ❌ `document.documentElement.setAttribute('data-theme', ...)` — use `useTheme()` |
| Don't add new hex color constants in pages | ❌ `const BG = '#0a0a1a'` |
| Don't use browser pop-ups | ❌ `window.confirm(...)`, `window.prompt(...)`, `window.alert(...)` — use `useDialogs()` |
| Don't use Tailwind `dark:` variant | ❌ `dark:hidden`, `dark:block` — these respond to OS preference, not our theme |

---

## 5. Global CSS Classes Available

```css
.card              /* Standard card container */
.btn               /* Base button */
.btn-primary       /* Orange brand button */
.btn-secondary     /* Outlined button */
.table-container   /* Wrapper for data tables */
.data-table        /* Table styling */
.nav-item          /* Sidebar navigation item */
.status-badge      /* Status pill */
.text-muted        /* Secondary text color */
.text-tertiary     /* Tertiary text color */
.border-soft       /* Border color */
.surface-1         /* Surface-1 background */
.surface-2         /* Surface-2 background */
.surface-3         /* Surface-3 background */
```

---

## 6. File Organization

```
src/
├── app/
│   ├── globals.css          ← All CSS variables & global styles
│   ├── layout.js            ← Pre-hydration script + ThemeProvider
│   └── ...
├── components/
│   ├── layout/
│   │   └── DashboardLayout.js  ← Uses useTheme() for toggle
│   └── ui/
│       ├── AppBadge.js
│       ├── AppButton.js
│       ├── AppCard.js
│       ├── AppDrawer.js         ← Right-side slide-in panel (review a change beside its row)
│       ├── AppLinkCard.js       ← Card with a gated redirect (isDeveloped + redirectTo), nudge otherwise
│       ├── AppEmptyState.js     ← Empty/placeholder state (sm/md/lg)
│       ├── AppImage.js          ← Image wrapper; plain <img> for arbitrary hosts, next/image for allowed ones
│       ├── UserAvatar.js        ← A person's photo, falling back to their initial
│       ├── AppInput.js
│       ├── AppTextarea.js       ← Multi-line field, same contract as AppInput
│       ├── AppModal.js
│       ├── AppMenu.js           ← Row-action menu (⋯) — grouped items, danger items
│       ├── AppSplitMenu.js      ← Split action button — the action on show + a chevron for the other actions
│       ├── AppPagination.js     ← Pagination with page numbers or compact
│       ├── AppSelect.js
│       ├── AppCountrySelect.js  ← Country dropdown; stores the ISO alpha-2 code, shows flag + localized name
│       ├── AppStatusBadge.js    ← Status badge using shared STATUS_CONFIG
│       ├── AppTable.js
│       ├── AppTabs.js           ← Tab navigation (underline/pills variants)
│       ├── ResultDelayEditor.js ← Scheduled-send delay (switch + hours & minutes), one canonical minute count
│       ├── DialogProvider.js    ← In-app confirm / prompt / notice (useDialogs)
│       ├── GlobalToast.js
│       └── Skeleton.js
├── lib/
│   ├── ThemeProvider.js     ← Central theme context
│   ├── notify.js            ← Raise an in-app toast (notify(type, message))
│   ├── constants.js         ← Shared STATUS_CONFIG, MONTHS, formatLabel, getWeekNumber
│   ├── hooks/
│   │   ├── useApi.js        ← Generic data-fetching hook (single + parallel)
│   │   └── ...              ← Future shared hooks
│   └── ...
└── tailwind.config.js       ← Maps bg-surface-1/2/3 utilities
```

---

## 7. Adding a New Page (Checklist)

- [ ] Page background uses `var(--bg-primary)` or Tailwind class
- [ ] Cards use `AppCard` or `var(--surface-1)`
- [ ] All text uses `var(--text-primary)` / `var(--text-secondary)` / `var(--text-tertiary)`
- [ ] No hex colors, no `text-slate-*`, no `text-white`/`text-black`
- [ ] Inputs use `AppInput` or `var(--bg-primary)` + `var(--border-primary)`
- [ ] Buttons use `AppButton`
- [ ] Tables use `AppTable`
- [ ] Modals use `AppModal`
- [ ] Theme toggle uses `useTheme()` hook
- [ ] Status colors (emerald/rose/amber/indigo) used only for semantic meaning
- [ ] Chart colors use `var(--chart-*)` tokens

### Blocs internes de la coquille et de la messagerie

`DashboardLayout.js` reste le point d'entrée public de la coquille. Ses blocs
`SidebarContent` et `ShellHeader`, ainsi que les helpers de navigation, sont dans
`src/components/layout/shell/`. Les layouts de section continuent d'importer
`DashboardLayout.js`.

`MessagingChat.js` conserve l'orchestration et les états. Ses blocs internes
`ConversationList`, `ConversationThread`, `ComposeMessageModal` et
`NewMessageButton` sont dans `src/components/messaging/chat/` ; ils reçoivent les
valeurs et actions du parent et n'ajoutent aucun conteneur DOM. Ces blocs restent
propres à leur surface, tandis que les composants UI génériques restent dans `ui/`.

### Participant HTML reference

The participant portal follows `participant-page.html`: a welcome banner,
compact metric cards, a command calendar, attention lists, announcements, and
a Learning section. The dashboard omits Rituals and Shortcuts. Its sentence-case typography
and navy/orange palette are scoped to participant routes by
`participant.module.css` and `participant-shell.module.css`; other sections keep
their existing theme. Colors are always expressed through theme variables.

`ParticipantCommandCalendar` in `src/components/ui/` provides month, week and day
views, search, task-status filtering, task/meeting toggles and personal reminders.
Only locally created reminders/meetings can be changed or removed. Official
program events link to existing program or assignment routes. Personal additions
remain in component memory until leaving or reloading the page, as in the HTML.

`AppStatusBadge` accepts an optional translated `label`; its existing status
configuration and callers remain compatible.

Participant shell uses the specified navy/orange palette in `participant-shell.module.css`.
Desktop collapse is persisted with `impactos_participant_sidebar_collapsed` and uses a 76px rail; mobile always renders expanded labels. Participant groups toggle independently, and collapsed group clicks expand the rail. `AppButton` exposes `data-variant` and `AppStatusBadge` exposes `data-status`/`data-status-variant` so scoped themes can style them without changing other sections. Participant selects use card surfaces, 12px corners and orange focus rings.

Participant active group styling uses `data-nav-kind="group"`; only active nested links use the solid orange surface. SearchableSelect exposes `data-select-trigger` and `aria-expanded` so the participant select theme applies to searchable dropdowns, with labels associated to the trigger. The participant brand header displays Future Studio / ImpactOS beside the logo and an outlined collapse control.

Participant announcements now live at `/participant/announcements`, sourced from the complete announcement notification history for the session recipient. Read/unread changes persist through the notification API; categorisation and personal pins are stored per recipient on the current browser. Uncategorized notifications default to Programme. The participant sidebar omits Assignments, Progress, Rituals and Follow-ups while their routes remain accessible. The home page links to the announcement hub.

Investor Space (`/investor/dashboard`) also hosts the shared welcome, calendar and announcement shortcut above investment tools. Investor accounts (session role or approved investor relationship) reach this home from `/participant`; the sidebar uses Investor Space as their primary entry instead of a duplicate common Dashboard. Other participant accounts keep their dashboard.
