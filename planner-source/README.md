# Personal OS planning UI
Uses the existing Google Tasks and Google Calendar connection through the original site's public browser client and owner-authenticated endpoints. No new OAuth callbacks, accounts, API scopes or credentials. Real items are fetched at runtime, not part of the deployed assets. Planner-created goals reuse existing owner-restricted goal storage; no seeded goals. The old site remains available.
Run `npm install && npm run build` in this directory, and `python3 export.py out ../planner`. Deploy only after regression tests; release through the existing GitHub Pages main branch. Rollback: revert the isolated planner release commit and confirm Pages has built, retaining the existing root. No database migrations are required.

## Follow-up continuity
On an existing task or immediately after marking it complete, choose **安排下一步**. Enter the action and pick a follow-up date (the **一周后** shortcut uses Beijing time). Saving creates a separate Google Tasks item with its own due date. The existing task is not renamed, rescheduled, modified, or reopened by that action.

The existing task resolution API receives the predecessor ID. The new task's notes also keep a bounded snapshot of the previous title, completion status, and notes, so context remains readable if the predecessor is no longer in the loaded list. Both tasks link in the planner while visible. Editing the follow-up's own notes preserves that snapshot. This does not configure device reminders.

Tests: `node --test planner-source/*.test.mjs`. The new regression uses synthetic tasks and the existing Google payload and resolution contracts. Public Pages assets contain code only, no account data. Rollback is the normal isolated Pages commit revert; Google Tasks are not deleted or migrated.

Write feedback: a dated follow-up closes the editor on submission, shows a pending banner, and reports success only after Google readback. An uncertain response keeps the original payload and idempotency key in this open page for a manual retry; do not create a replacement while uncertainty remains. Completion and reopen show a pending state on the row, then display the confirmed Google status without waiting for the list refresh. No Google, scheduler, audit, account, storage, or access changes in this release.

Isolated write audit exercised create, edit due date, completion failure/success, reopen, follow-up network failure and exact retry, long-term goal save and device-only channel save in 320, 390 and 1280 pixel Chromium. With deliberately delayed test responses, follow-up and completion acknowledged the click immediately; measured timings are not live Google or iPhone latency. The existing legacy root app-loader verification mismatch is outside this change.

## Calendar and task tab switching
Tabs render from the authenticated data already in memory. Changing tabs does not renew the Calendar request; initial load, date-range changes, explicit refresh and the existing focus/online rules still do. The task list renders the first 40 results per filter; “显示更多任务” adds 40 without a network call or changing any tasks. Switching tabs preserves the current filter and how many results have been opened.

## Scoped refresh after verified writes (v24)

The selected-day calendar initially renders at most 24 tasks, with an explicit button to expand the list. Its total still uses all loaded tasks. The in-page brand artwork is 240 px; installation icons are unchanged. The task editor keeps its backdrop tint without a full-screen blur.

Following a verified title/note edit, paint the returned fields without list or calendar requests. On verified creation or follow-up, insert the returned task ID immediately, then refresh only tasks and their scheduling metadata after feedback has painted. A short task-only reconciliation also follows rescheduling and completion/reopen; it is coalesced across nearby writes. Preserve and restart any invalidated in-flight task read, including when a write fails. Memo edits refresh only goals. Calendar refresh still runs on an explicit refresh, a fresh date range, and the existing focus/online triggers. Google receipt validation and idempotency remain unchanged; this does not make the provider write itself faster.

## Opening Personal OS (v25)

After the browser initializes, show the usable date grid and navigation while reads are pending, not an empty data result. A returning session whose saved token is not near expiry starts the existing read-only Tasks and Calendar requests alongside account verification. These early results are only consumed after the existing account check succeeds and the account and token still match; otherwise discard them and use the normal read path. No private task/calendar cache, added permission, API schema change or login bypass. Expiring sessions use the original auth-first flow. Task scheduling metadata loads independently.

### Installed launch: paint the public shell first

For the exact, query-free Planner install URL, a controlling service worker returns only the previously loaded static HTML and revalidates it in the background. The first visit and visits without a warm shell still fetch the document. Other paths, OAuth callbacks, manual new-data refresh, cloud read/write requests, and account verification keep their existing behavior. Never store task/calendar payloads in the service worker. This improves time to the usable date grid, not the latency of fetching or confirming private data from Google.

### Calendar weather
The calendar shows a compact weather card instead of the duplicate dated task list. Date markers stay visible, calendar events can be expanded inside the calendar, and task management remains on the Tasks page. The weather card asynchronously calls Open-Meteo, with no task data, credentials or referrer. Manual city search is available worldwide; common cities can be selected even if search fails. Manual place is stored locally. The device requests location only after the user presses 我的定位, uses weather coordinates rounded to 0.1 degrees and never persists those coordinates. Failures or timeouts do not block the calendar.

### One-screen calendar
On phones the calendar uses a compact date grid and weather summary, leaving room for the fixed bottom navigation. Agenda details and the city chooser open dialogs instead of enlarging the page. Normal-size overviews need no vertical scrolling; short or enlarged layouts still allow content to be reached rather than clipped. Moving between Calendar and Tasks preserves the current weather in the open app, including a user-triggered position; reopening the app keeps only the last manually selected city. Private appointment and task storage are unchanged.

### Calendar date and festivals
The header summarizes today's Gregorian and common lunar festivals in Beijing time. Lunar festivals and Qingming use the Hong Kong Observatory's published calendar tables for 2026–2030 (link in source); after that period the header still shows Gregorian holidays and the date. Explicitly named birthdays/anniversaries already in today's authenticated Google data may also appear; no extra request or storage. Selecting a calendar date opens the Tasks view filtered to that date, including dates beyond the default 30-day view. The date filter includes completed tasks and defaults new task forms to the chosen day.

### Gregorian dates, lunar dates and solar terms

The date grid keeps the Gregorian day as the primary number. Its secondary label is the lunar day (month name on the first day), or the solar term when one falls on that date. The current-day heading and selected-date Tasks view show the complete lunar date. Selecting a day still opens that day's Tasks. Weather and personal anniversary behavior are unchanged.

The bundled, date-only 2025–2030 data comes from the [Hong Kong Observatory Gregorian–lunar conversion tables](https://www.hko.gov.hk/en/gts/time/conversion.htm), in UTC+08. Leap months have a separate month start. Beyond the verified range, supported browsers still show the lunar date through the Chinese calendar in Intl, but do not guess solar terms. The calendar display adds no network requests.

### Shell/bridge compatibility across staggered release and rollback

`npm run build` generates the bridge filename from the canonical public module SHA-256 (first 16 hex); export copies that exact module to the content-addressed filename and preloads it. Keep the stable `cloud-bridge.mjs` for already-installed older shells and preserve published fingerprinted modules and Next assets until old clients have aged out. Stable mutable modules remain network-first. If a cached newer HTML cannot fetch its bridge, the stable bridge is an explicit compatibility fallback; exact reads, goal create/link recovery and nonordinary follow-up requiring the new bridge are guarded before writes and retain pending drafts/receipts. Ordinary tasks remain available according to the fallback bridge's capabilities. An older Edge without history pagination returns a clear capability error, not a fabricated history result. No new server deployment is needed for this shell-only change, but history pagination itself requires the #67 Edge endpoint. The current direct helper modules are byte-identical across #65–#68; if future versions change them incompatibly, version their dependency closure rather than relying on the top-level bridge hash alone.
