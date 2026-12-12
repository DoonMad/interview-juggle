# Recruitment store

Import `openStore` and `DEMO_NOW` from `./core/store.mjs`. All calls are synchronous. The default SQLite database is in memory. Pass `filename` for persistence. The demo clock defaults to Wednesday 9 December 2026, 09:00 in Pune. Pass a clock function, ISO timestamp or Date as `now` to override it. The fixture week is the Monday–Sunday week of the clock at database creation. Call `close()` to release the database.

| Call | Result |
| --- | --- |
| `snapshot()` | `{now,timezone,interviews,risks,actions}`. The roster contains the 30 interviews in the fixture week. Candidate briefs also include earlier rounds. |
| `brief(candidateId)` | `{candidateId,candidate,role,summary,interviews,risks,evidence,nextSteps}` ordered from oldest interview to latest. |
| `propose({interviewId,kind})` | Creates or retrieves a pending draft from a current risk. Returns the action. |
| `decide({actionId,approve})` | Accepts a boolean and returns the stored action. Approval records exactly one simulated local delivery. Rejection records no delivery. |
| `feedback({interviewId,panelist,text})` | Appends a note from an assigned panelist and returns the updated interview. |
| `syncCalendar({interviewId,eventId,startsAt,status,updatedAt})` | Applies a trusted read-only calendar import and returns the interview, including `calendar:{eventId,updatedAt}`. |

Every interview has `id,candidateId,candidate,role,round,startsAt,panelists,status,feedback,week`. Feedback entries have `panelist,text,at`. Six featured candidates use lowercase first-name candidate IDs and `i-<first name>` interview IDs.

Every risk has `id,interviewId,candidateId,kind,severity,title,reason,evidence,nextStep,owner,clarificationQuestion`. The owner is the intended recipient. The question is a single source-grounded follow-up that can be shown directly to the recruiter. Evidence is an array of `{source,detail}`. Severity is `high` or `medium`. Pass the risk's exact `kind` to propose.

Every action has `id,interviewId,kind,title,recipient,draft,status,createdAt,decidedAt`. Status is `pending`, `approved`, `rejected`, or `stale`. The server controls recipients and draft content. A change to underlying interview evidence invalidates pending approval. Repeat approval of an approved action is idempotent. Domain errors carry numeric `status` and string `code`.

The store caps simulated delivery at one per interview, issue and recipient, including on subsequent days. A recruiter can inspect the unresolved evidence after approving a reminder. Sending the reminder does not resolve the underlying issue.

When an imported invite moves to the day the candidate requested, checking access to that new slot is a distinct action. It needs a fresh approval even if the recruiter previously approved asking for availability.

Pass `scheduled:true` to `propose` for an unattended review. A previous rejection suppresses another scheduled draft for the same evidence across days. A manual request can retry immediately. A change in the underlying records permits a new scheduled draft.

All timestamps, including Imran’s Wednesday morning email, are synthetic for the demonstration. Farhan’s Tuesday 18:00 message promised feedback by end of day. The demo treats that as due at the start of Wednesday in Pune. Relative dates in candidate replies are anchored to the incoming email.

Calendar fields are required. Use ISO timestamps with an explicit timezone and a status of `scheduled` or `cancelled`. The first import binds an event to one interview. Older revisions and identical replays return the current interview. Conflicting revisions or bindings raise 409. A changed revision invalidates pending approvals. Cancelled interviews remain in the tracked cohort and do not produce actionable risks.
