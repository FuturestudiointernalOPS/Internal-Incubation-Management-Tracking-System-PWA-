# Task sync with Google Calendar — implementation plan

Status: **plan only** (nothing in this document is implemented yet).
Companion document: [`GOOGLE_CALENDAR_SYNC.md`](GOOGLE_CALENDAR_SYNC.md) — the
existing integration for sessions, coaching appointments and venture milestones.

---

## 0. The short version

Most of the work already exists. The OAuth flow, the dedicated **“Future
Studio”** calendar, the encrypted token vault, the two-way sync, the cron, the
webhook and the per-person connection UI are all shipped. Tasks were the one
object **deliberately switched off**. Their rules
(`taskToGoogleEvent`, `planTaskSync`, `fingerprintEvent`, `isPlatformEvent`) and
their data access (`listSyncableTasksForUser`, `listTaskLinks`,
`upsertTaskLink`, `deleteTaskLink`) are still in the code and still unit-tested.

So this is **not** a new integration. It is a **re-enable plus hardening**:
wire the task plan back into the existing push, fix the deep link, settle the
scope rules, and add service-level tests.

Suggested effort: **1.5 – 2 days**, split into three half-day milestones
(§ 6).

---

## 1. What “sync” should mean — decisions to confirm first

Recommended defaults, consistent with the rules already stated in
`GOOGLE_CALENDAR_SYNC.md`:

| Question | Recommended answer | Why |
|---|---|---|
| Direction | **Platform → Google only** | The platform is already the source of truth for every other object. Google edits on a task copy are not written back. |
| Which tasks | Tasks the person **owns** (`user_id`) or **is assigned** (`assigned_to`) | Same rule the task list uses for a non-`view_all` caller. |
| Supervised tasks | **No** | `supervisor_id` is a management view, not the supervisor’s own work. A manager’s calendar must not fill with their team’s tasks. |
| Dates | Only tasks with a `start_date` or `end_date` | A task with no date has nowhere to sit in a calendar. |
| Archived tasks | **Excluded** (`status = 'archived'`) | Archiving is the “hide it” signal. |
| Completed tasks | Keep the copy for **30 days**, then stop syncing it (and delete the copy) | Keeps the history useful without accumulating years of green events. |
| Subtasks | **Include**, prefixed `↳` | They carry real work and real dates. If this proves noisy, excluding them is a one-line filter. |
| Representation | **All-day event**, `transparency: "transparent"` (free) | Matches the current task body: a deadline is not a meeting. |
| Identity | `extendedProperties.private.fs_source = "impactos"`, `fs_task_id = <id>` | Already written by `taskToGoogleEvent`; lets the pull skip our own copies. |
| Multiple assignees | One copy **per person’s own connection** | Each connection has its own `google_calendar_task_links` rows; the same task is one event in each assignee’s calendar. |
| Un-assignment / deletion | Remove the copy from that person’s calendar | `planTaskSync` already turns any link with no matching task into a delete. |
| OAuth scope | **Unchanged** (`calendar.app.created`) | Already covers writing to the Future Studio calendar; no re-consent needed. |

If the product owner wants Google edits to move a task in ImpactOS, that is a
**different feature** (§ 7) with conflict handling, not a small extension.

---

## 2. What already exists (and is tested)

| Piece | Where | State |
|---|---|---|
| Task → event body, all-day, `+1` day exclusive end, `✓` for done | `src/services/integrations/googleCalendar/mapping.js` → `taskToGoogleEvent` | Done, unit-tested |
| Create / update / delete plan by fingerprint | same file → `planTaskSync`, `fingerprintEvent` | Done, unit-tested |
| Recognise our own copies when reading Google back | same file → `isPlatformEvent` | Done, unit-tested |
| Dated tasks owned by or assigned to a person | `src/models/integrations/googleCalendar.js` → `listSyncableTasksForUser` | Done (scope needs one decision, § 3.3) |
| Task ↔ event links + fingerprint | `google_calendar_task_links`, `listTaskLinks`, `upsertTaskLink`, `deleteTaskLink` | Done |
| Push engine that creates, patches, deletes and recreates on 404 | `src/services/integrations/googleCalendar/index.js` → `pushCalendarEvents` | Done **for events only** — the task branch is missing |
| Pull that skips our copies | `index.js` → `pullEvents` | Done |
| Triggers: connect, “Sync now”, dashboard-if-stale, webhook pull, cron | `index.js` | Done |
| Connection control in the shared header, all roles | `src/components/integrations/GoogleCalendarConnect.js` | Done |

The only missing wire is in `pushCalendarEvents`: it currently lists
`listUserCalendarEvents` and `listEventLinks`, then calls `planEventSync`. The
task queries and `planTaskSync` are never called.

---

## 3. Work items

### 3.1 Re-enable the task branch in the push

In `pushCalendarEvents` (`src/services/integrations/googleCalendar/index.js`):

1. Load `listSyncableTasksForUser(userId, options)` and `listTaskLinks(userId)`
   alongside the event queries (`Promise.all`).
2. `const taskPlan = planTaskSync(tasks, links, { appUrl, tasksPath })`.
3. Apply it with the **same lifecycle** as events:
   - create → `insertEvent` → `upsertTaskLink`
   - update → `patchEvent`; on a 404/410 (deleted by hand in Google) recreate
     with `insertEvent` → `upsertTaskLink`
   - delete → `deleteEvent` (ignore 404/410) → `deleteTaskLink`
4. Return the counts next to the event counts:
   `{ created, updated, deleted, tasks: { created, updated, deleted } }`.
5. Keep the existing `exclusive(userId, …)` lock — a task sync must not run
   concurrently with an event sync for the same person.

Note: do **not** send `sendUpdates: "all"` for task copies. That option exists to
notify session guests; a task has no guests, and passing it is harmless but
pointless. A plain `insertEvent`/`patchEvent`/`deleteEvent` call is enough.

### 3.2 Fix the deep link in the event description

`taskToGoogleEvent` hardcodes `${appUrl}/admin/operations/tasks`. That is wrong
for staff, members and anyone who never sees `/admin`.

- Add a `tasksPath` option (defaulting to the admin route for compatibility) and
  have the service resolve it from the person’s role/space.
- Candidate surfaces today: `/admin/operations/tasks` and `/staff/tasks`. If a
  member/participant task surface exists by then, add it to the resolver;
  otherwise fall back to the person’s home (`roleHomeHref`).
- Cover the resolver with a unit test (admin → admin route, staff → staff route).

### 3.3 Tighten the scope query

`listSyncableTasksForUser` currently selects:

```sql
WHERE (user_id = ? OR assigned_to = ?)
  AND (start_date IS NOT NULL OR end_date IS NOT NULL)
  AND COALESCE(end_date, start_date) >= CURRENT_DATE - ?::int
ORDER BY id LIMIT ?
```

Add, per § 1:

```sql
AND status <> 'archived'
AND (status <> 'completed' OR completed_at IS NULL
     OR completed_at >= NOW() - INTERVAL '30 days')
```

Decide explicitly whether `parent_task_id IS NOT NULL` (subtasks) is included.
Keep the `pastDays = 90` window and `limit = 500` as the safety cap.

### 3.4 Completion and updates

Already handled by `taskToGoogleEvent`:

- status change → new fingerprint → `patchEvent`;
- completing a task → title gains `✓`, status line becomes `Done`;
- title, description, priority or a date change → fingerprint changes → patch;
- a task that loses its last date → `taskToGoogleEvent` returns `null` →
  `planTaskSync` emits a delete for the existing link.

No extra code needed; add tests to prove it.

### 3.5 Legacy reconciliation

Tasks were synced in an earlier iteration, then switched off. The links table
was **not** dropped, and `resetCalendar` only clears it when the Future Studio
calendar itself is deleted. Therefore, on the first sync after re-enabling:

- a task that still has a link and an unchanged body → **no Google call**;
- a task whose body changed while sync was off → one `patchEvent`, no duplicate;
- a copy deleted by hand in Google → 404 → recreated;
- a calendar deleted and recreated → links were already cleared → fresh creates.

Before enabling in production, run a **read-only audit in staging**: count
`google_calendar_task_links` per user, and list Future Studio events carrying
`extendedProperties.private.fs_task_id`. They should agree. If a link is missing
but an event with the same `fs_task_id` exists, the plan will create a second
copy — a one-off cleanup (delete the orphan event, or insert the missing link)
prevents the duplicate.

### 3.6 Copy and UI

- Update the connect hint in both locales
  (`src/locales/{en,fr}/googleCalendar.json` → `googleCalendar.connectHint`) to
  name tasks alongside sessions, coaching appointments and milestones.
- Optional: after “Sync now”, surface the counts
  (`notify("success", …)` with tasks created/updated/deleted). Keep it behind
  the existing `googleCalendar.*` namespace.
- No new screen. Tasks are managed where they already are; Google receives a
  copy. The dashboard must **not** render the copies (they are platform events
  and `pullEvents` skips them), so there is no double entry.

### 3.7 Feature flag and rollout

Add `GOOGLE_CALENDAR_TASKS` (`off` by default for the first deploy):

- read it in `pushCalendarEvents`, skip the task branch when not `on`;
- document it in § 5 of `GOOGLE_CALENDAR_SYNC.md` and in the environment notes.

Sequence:

1. staging, flag **off**, deploy — no behaviour change;
2. staging, flag **on**, audit with a test account (§ 3.5, § 5);
3. production, flag **off** deploy, then turn **on** for a small test group if
   the hosting lets us scope env vars, otherwise flip globally after QA.

### 3.8 Tests

Extend `src/__tests__/google-calendar-sync.test.js` (pure rules) and add a
service test alongside it:

- push creates one event per dated task, per person;
- unchanged task → **zero** Google calls;
- title/date/status change → exactly one `patchEvent`;
- completing → `✓` in the summary;
- task deleted or un-assigned → `deleteEvent` + link removed;
- task without dates → skipped, and any old link deleted;
- archived / completed-past-retention → not in the plan;
- patch answers 404 → recreate once;
- two people assigned the same task → each gets their own event;
- deep link follows the role;
- `pullEvents` still skips the task copies.

Then: `npm run lint` (0 errors), `npm run i18n:parity`, `npm test`.
The production test (`docs/PRODUCTION_TEST.md`) is required before `G → main`;
staging and production are different databases.

### 3.9 Documentation

Update `docs/GOOGLE_CALENDAR_SYNC.md`:

- § 1 table: remove “tasks are deliberately not synchronised”;
- § 3 sync: add the task branch and its rules;
- § 7 limits: state the one-way rule, the retention window, the subtask policy;
- § 5 env: add `GOOGLE_CALENDAR_TASKS`.

---

## 4. Suggested order of work

1. Scope mutations in the model + tests (pure, no Google).
2. Re-enable `pushCalendarEvents` behind the flag + service tests.
3. Deep-link resolver + tests.
4. Locale copy + optional sync counts.
5. Staging audit and manual QA.
6. Docs, flag on, production rollout.

---

## 5. Manual QA (staging only)

1. Connect a test account → the Future Studio calendar exists.
2. Create a dated task → “Sync now” → an all-day event appears, marked free.
3. Rename the task → “Sync now” → the event title follows.
4. Complete the task → the event title gains `✓`, status `Done`.
5. Remove both dates → “Sync now” → the event disappears.
6. Assign the task to a second connected test account → each account has its own
   copy; the first assignee keeps theirs.
7. Delete the copy by hand in Google → “Sync now” → it comes back (platform is
   the source of truth).
8. Create an event in the **personal** calendar → it never appears in ImpactOS.
9. Archive a task → its copy disappears.
10. Disconnect → the Future Studio calendar stays in Google; no credentials
    remain server-side.

---

## 6. Milestones and effort

| Milestone | Content | Effort |
|---|---|---|
| M1 — rules and scope | § 3.1, § 3.3, § 3.4 tests | ½ day |
| M2 — links, flag, staging | § 3.2, § 3.5, § 3.7, manual QA | ½ day |
| M3 — polish and rollout | § 3.6, § 3.8, § 3.9, production | ½ – 1 day |

---

## 7. Explicit non-goals (and when to reconsider)

| Not in this plan | Why | What it would take |
|---|---|---|
| **Two-way** task editing (move a task in Google → move it in ImpactOS) | Breaks “the platform is the source of truth”; needs conflict and re-assignment rules | Read task copies back, detect changed dates, decide who wins, protect against sync loops |
| Instant push on task write | Touches every task create/update/delete path | Call `syncUser` (or a task-only sync) after the write, debounced |
| Time-blocking tasks (timed events) | Tasks carry dates, not hours | Add a time field to the task model and UI |
| Google reminders / notifications for tasks | Needs Events/Reminders APIs and a different consent story | Separate scopes and product decision |
| Syncing tasks you merely supervise | Fills a manager’s calendar with someone else’s work | A per-person “include supervised tasks” opt-in |
| Syncing project tasks nobody is assigned | Unclear whose calendar should receive them | A project-owner “watch this project” setting |

---

## 8. Risks

- **Duplicate copies** if the link table and Google drift (lost links, restored
  database). Mitigation: the § 3.5 audit; a periodic reconcile keyed on
  `fs_task_id`.
- **Noisy calendars** for people with hundreds of tasks. Mitigation: the
  90-day window, the 30-day completion retention, the archived filter, and a
  possible subtask opt-out.
- **Multi-instance race**: the “one sync per user” lock is per process, as
  documented; two serverless instances can still race. Worst case is a duplicate
  copy, already listed as a known limit.
- **Role drift**: a person who changes space keeps a deep link to an old
  surface. Mitigation: resolve the link at sync time, not from a stored value.
