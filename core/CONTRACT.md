# Recruitment store

Import `openStore` and `DEMO_NOW` from `./core/store.mjs`. All calls are synchronous. The default SQLite database is in memory. Pass `filename` for persistence. The demo clock defaults to Wednesday 9 December 2026, 09:00 in Pune. Pass a clock function, ISO timestamp or Date as `now` to override it. The fixture week is the Monday–Sunday week of the clock at database creation. Call `close()` to release the database.

| Call | Result |
| --- | --- |
| `snapshot()` | `{mode,now,timezone,interviews,risks,actions}`. Demo starts with 30 current interviews. Pilot includes all manually recorded rounds across dates. |
| `createInterview({candidateId,candidate,role,round,panelist,startsAt,offerDue?})` | Records one 60-minute round. Returns the existing record on an identical retry. |
| `changeInterview({interviewId,expectedStart,expectedRevision,startsAt})` | Moves a future manual round to a future slot. Replace `startsAt` with `status:'cancelled'` to cancel. Copy the round's `scheduleRevision` as `expectedRevision`. Stale times or revisions return 409. |
| `addRecruiterNote({interviewId,text})` | Returns `{interviewId,text,at}`. Identical trimmed notes on the same round retain the original timestamp. Maximum 2,000 characters. |
| `recruiterNotes(candidateId)` | Local dashboard notes only. Kept outside panel evidence, tracker briefs, Eve tool responses and drafts. The dashboard brief endpoint adds them as a separate field. |
| `brief(candidateId)` | `{candidateId,candidate,role,summary,interviews,risks,evidence,nextSteps}` ordered from oldest interview to latest. |
| `propose({interviewId,kind})` | Creates or retrieves a pending draft from a current risk. Returns the action. |
| `decide({actionId,approve})` | Accepts a boolean and returns the stored action. Approval records exactly one simulated local delivery. Rejection records no delivery. |
| `feedback({interviewId,panelist,text})` | Appends a note from an assigned panelist and returns the updated interview. |
| `syncCalendar({interviewId,eventId,startsAt,status,updatedAt})` | Applies a trusted read-only calendar import and returns the interview, including `calendar:{eventId,updatedAt}`. |

Every interview has `id,candidateId,candidate,role,round,startsAt,panelists,status,feedback,week`. Feedback entries have `panelist,text,at`. Six featured candidates use lowercase first-name candidate IDs and `i-<first name>` interview IDs.

Every risk has `id,interviewId,candidateId,kind,severity,title,reason,evidence,nextStep,owner,clarificationQuestion`. The owner is the intended recipient. The question is a single source-grounded follow-up that can be shown directly to the recruiter. Evidence is an array of `{source,detail}`. Severity is `high` or `medium`. Pass the risk's exact `kind` to propose.

Feedback risks add `reviewStatus` and `reviewPanelist` so the owner of a gap can differ from the speaker. A skipped skill goes to the recruiter, even if the same note includes a separate observation. The latest assessment for that author may include `coverage` (unassessed or clarify_conflict). The single-note coach has no cross-round history. It returns no panelist question for unassessed topics and maps contradictory recommendations to needs_recommendation and contradictory coverage to needs_detail.

Every action has `id,interviewId,kind,title,recipient,draft,status,createdAt,decidedAt`. Status is `pending`, `approved`, `rejected`, or `stale`. The server controls recipients and draft content. A change to underlying interview evidence invalidates pending approval. Repeat approval of an approved action is idempotent. Domain errors carry numeric `status` and string `code`.

The store caps simulated delivery at one per interview, issue and recipient, including on subsequent days. A recruiter can inspect the unresolved evidence after approving a reminder. Sending the reminder does not resolve the underlying issue.

When an imported invite moves to the day the candidate requested, checking access to that new slot is a distinct action. It needs a fresh approval even if the recruiter previously approved asking for availability.

Pass `scheduled:true` to `propose` for an unattended review. A previous rejection suppresses another scheduled draft for the same evidence across days. A manual request can retry immediately. A change in the underlying records permits a new scheduled draft.

## Workspace modes

`openRecruiterStore()` opens the shared file for the dashboard, Eve and calendar import. `RECRUITER_MODE` defaults to `demo` with a fixed clock and `.local/recruiter.sqlite`. The demo uses synthetic timestamps. Farhan’s Tuesday 18:00 message promised feedback by end of day. The demo treats that as due at the start of Wednesday in Pune. Relative dates in candidate replies are anchored to the incoming email.

`pilot` starts empty with the system clock and `.local/pilot.sqlite`. `RECRUITER_DB` overrides the filename. Each database belongs to one mode. Use `openStore({mode:'pilot', now})` for an isolated rehearsal. Pilot retains every round in the tracked roster, including cancellations.

Use a stable reference matching `[a-z0-9][a-z0-9-]{0,63}` for one person and role. Names alone never identify candidates. The tracker blocks overlapping slots for that reference or the same normalized panelist name. A booking and the overlap check run in one write transaction. Enter a zoned ISO start and optionally a date-only `offerDue` in IST for that round. A competing deadline flags HR for review. Moving or cancelling a round preserves its history and invalidates pending drafts.

Each manual round starts at revision zero. Each move increments the revision, including a return to an earlier time. Older clients may omit the revision only when the slot has never been revisited. When a booking changes, refresh its brief and confirm the new details before trying again. Creating an interview at a retired time for the same candidate, round and panelist returns 409 to prevent duplicate retries.

Feedback opens at the scheduled start. After one hour, a manual round reports `elapsed` without feedback or `completed` with feedback. After 24 hours without feedback, the tracker asks the recruiter to verify attendance before following up. Calendar imports cannot move a manual round with feedback, silently reopen a local cancellation or double book a slot.

Calendar fields are required. Use ISO timestamps with an explicit timezone and a status of `scheduled` or `cancelled`. The first import binds an event to one interview. Older revisions and identical replays return the current interview. Conflicting revisions or bindings raise 409. A changed revision invalidates pending approvals. Cancelled interviews remain in the tracked cohort and do not produce actionable risks.
