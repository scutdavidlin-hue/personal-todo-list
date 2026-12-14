# Personal OS planning UI
Uses the existing Google Tasks and Google Calendar connection through the original site's public browser client and owner-authenticated endpoints. No new OAuth callbacks, accounts, API scopes or credentials. Real items are fetched at runtime, not part of the deployed assets. Planner-created goals reuse existing owner-restricted goal storage; no seeded goals. The old site remains available.
Run `npm install && npm run build` in this directory, and `python3 export.py out ../planner`. Deploy only after regression tests; release through the existing GitHub Pages main branch. Rollback: revert the isolated planner release commit and confirm Pages has built, retaining the existing root. No database migrations are required.

## Follow-up continuity
On an existing task or immediately after marking it complete, choose **安排下一步**. Enter the action and pick a follow-up date (the **一周后** shortcut uses Beijing time). Saving creates a separate Google Tasks item with its own due date. The existing task is not renamed, rescheduled, modified, or reopened by that action.

The existing task resolution API receives the predecessor ID. The new task's notes also keep a bounded snapshot of the previous title, completion status, and notes, so context remains readable if the predecessor is no longer in the loaded list. Both tasks link in the planner while visible. Editing the follow-up's own notes preserves that snapshot. This does not configure device reminders.

Tests: `node --test planner-source/*.test.mjs`. The new regression uses synthetic tasks and the existing Google payload and resolution contracts. Public Pages assets contain code only, no account data. Rollback is the normal isolated Pages commit revert; Google Tasks are not deleted or migrated.
