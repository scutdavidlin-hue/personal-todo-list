# Personal OS planning UI
Uses the existing Google Tasks and Google Calendar connection through the original site's public browser client and owner-authenticated endpoints. No new OAuth callbacks, accounts, API scopes or credentials. Real items are fetched at runtime, not part of the deployed assets. Planner-created goals reuse existing owner-restricted goal storage; no seeded goals. The old site remains available.
Run `npm install && npm run build` in this directory, and `python3 export.py out ../planner`. Deploy only after regression tests; release through the existing GitHub Pages main branch. Rollback: revert the isolated planner release commit and confirm Pages has built, retaining the existing root. No database migrations are required.

## Follow-up continuity
On an existing task or immediately after marking it complete, choose **安排下一步**. Enter the action and pick a follow-up date (the **一周后** shortcut uses Beijing time). Saving creates a separate Google Tasks item with its own due date. The existing task is not renamed, rescheduled, modified, or reopened by that action.

The existing task resolution API receives the predecessor ID. The new task's notes also keep a bounded snapshot of the previous title, completion status, and notes, so context remains readable if the predecessor is no longer in the loaded list. Both tasks link in the planner while visible. Editing the follow-up's own notes preserves that snapshot. This does not configure device reminders.

Tests: `node --test planner-source/*.test.mjs`. The new regression uses synthetic tasks and the existing Google payload and resolution contracts. Public Pages assets contain code only, no account data. Rollback is the normal isolated Pages commit revert; Google Tasks are not deleted or migrated.

Write feedback: a dated follow-up closes the editor on submission, shows a pending banner, and reports success only after Google readback. An uncertain response keeps the original payload and idempotency key in this open page for a manual retry; do not create a replacement while uncertainty remains. Completion and reopen show a pending state on the row, then display the confirmed Google status without waiting for the list refresh. No Google, scheduler, audit, account, storage, or access changes in this release.

Isolated write audit exercised create, edit due date, completion failure/success, reopen, follow-up network failure and exact retry, long-term goal save and device-only channel save in 320, 390 and 1280 pixel Chromium. With deliberately delayed test responses, follow-up and completion acknowledged the click immediately; measured timings are not live Google or iPhone latency. The existing legacy root app-loader verification mismatch is outside this change.

## Channel and customer follow-up (v16)
The follow-up board groups active cards by Beijing-calendar due date, no date or an upcoming date. A quick note updates the current customer's existing record and retains up to 30 prior notes. Channel focus rows can be bulk-added by pasting one per line, can link to an explicitly selected existing contact, and never create or replace a contact or an imported workbook. Imports skip existing names without overwriting. All added state is scoped to the signed-in account on that device only.

Customers explicitly marked as already cooperating have a seven-item project checklist; the assumed poverty-alleviation check is only a default, with an explicit confirm or uncheck. No tentative customer is promoted automatically. Original customer workbook rows remain unchanged. The change is static only, with neither a cloud data migration nor an index of private names in release assets.
