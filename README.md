# The Interview Juggle

**Choose the demo model on Windows.** After setup, use `npm run start:chatgpt` for the dashboard and Eve with your ChatGPT subscription. This skips Qwen and overrides the local model flag for the launched processes only. AI requests send interview context to the provider and count against account limits. Use fictional records. If sign-in is needed, stop the launcher, run `npm run dev`, enter `/login`, then exit and relaunch. Switch with `npm run stop:local` followed by `npm run start:local` for local Qwen. There is no automatic provider switch.

Priyanka is running 30 interviews this week. A calendar says a panelist is free, a candidate reports a broken link, and two interviewers disagree about Rohit. This local Eve agent gives her the source for each concern, drafts the next message for her review, and preserves the evidence for the hiring manager. All people and records in the demo are fictional.

![Recruiter reviewing the Wednesday risk queue](web/preview.png)

## Start the complete app on Windows x64

Run `npm run start:local` at the project root. Open the URL printed after **Ready**, normally http://127.0.0.1:4173. Keep the terminal open. Use Ctrl+C or run `npm run stop:local` from another terminal in this folder. Close any previous manual servers first. The launcher only controls its own children.

On a fresh checkout with a Vulkan-compatible GPU, install Node 26 and run these PowerShell commands once. The model download is about 2.5 GB.

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
.\scripts\start-local-model.ps1 -PrepareOnly
```

If your default Node is 25, the launcher can use Node 26.15.0 from npm's offline cache. Populate it once with `npm exec --yes --package=node@26.15.0 -- node -v`. No system PATH change is needed.

The launcher reads the ignored `.env` on startup. Existing shell variables take priority. Restart after editing. Use a new `RECRUITER_DB=.local/rehearsal.sqlite` for fresh demo records. To start empty, set `RECRUITER_MODE=pilot` and choose a different new file. Keep the model, Eve and dashboard on distinct loopback ports. Local inference requires no credentials. Run live calendar monitoring separately.

If you already started the trusted local Qwen server manually, use `npm run start:local -- --reuse-model` to share it. This option checks its model alias and health and leaves that server running at shutdown.

## Rehearse the demo

Select Meera’s interview and click **Review message**. Verify the sender, round and receipt time in IST. Try “My meeting link is broken. Kal interview reschedule kar sakte hain? I have another offer. I must respond by Friday.” Check the quotes, offer deadline and clarification for “kal”. **Record message & update queue** shares evidence with Eve and the manager brief, raising one candidate follow-up and one HR deadline. **Mark message resolved** closes the selected message risk. Saving evidence privately leaves the queue unchanged. No inbox monitoring, booking changes or sends happen during ingestion.

Use a new demo database for a repeatable Wednesday, 9 December 2026. All changes persist. Avoid using real candidate data.

| Try this | Check the result |
| --- | --- |
| Open the morning queue and inspect Imran | Find the evidence behind the link concern and the proposed next step. |
| Open Rohit's printable manager brief | Compare Neha's 2/5 concurrency observation with Arjun's recommendation. Check the names and rounds against both quotes. |
| Use Ask Eve and Chat with Eve | Ask what evidence is missing. Inspect the source. An unusable model response can fall back to the tracker. |
| Prepare a draft and reject it | Check recipient and wording. Verify no simulated delivery was recorded. Approve another draft and check the action log. |
| In Interviews, create a future round and try another with the same panelist and time | The second booking should be blocked. Reschedule the original, refresh, cancel it and verify the status. |
| Log a past round and open Record panel feedback | Try “good guy”, then “Solved the queue problem but missed the concurrent update race.” Compare coaching and save the revised note. |
| Try Dictate feedback in a supported browser | Allow the microphone only for fictional speech. Check the transcript before saving. Typing remains available if access is denied. |
| Open Insights | Expand a panelist and inspect the underlying sample size before interpreting a pattern. |

The dashboard's interview form writes to the local tracker directly. The agent's scheduling tools use their own approval prompts. Run `npm run eval:offline` on Node 26 to exercise approval, denial and stale-record checks with the scripted model.

## Run the recruiter workspace

To start with an empty roster and the current clock, run `npm run pilot` on Node 26.x. See the [pilot walkthrough](PILOT.md) for scheduling, feedback, private notes and using Eve with the same data. Run `node scripts/package-agent.mjs --pilot` for the dashboard bundle. The default packager still produces the agent-only submission.

Use Node 26.x and npm. From the extracted project directory:

```sh
npm ci
npm run demo
```

Open **http://127.0.0.1:4173**. The local dashboard and SQLite tracker work without model credentials. The week is fixed at Wednesday, December 9, 2026 at 09:00 IST. To rehearse with fresh data, use a new filename in `RECRUITER_DB`. Both processes must use the same file and project working directory. Approved drafts go into a local simulated outbox.

### Try a 31st interview in the demo

1. Choose **New interview**. Enter Nila Roy, ID `nila-31`, Data Analyst, Case study, Anil Nair, **7 December 2026 at 11:00 IST**. Leave the offer deadline blank.
2. Check the queue. More than 24 hours have elapsed on the demo clock. The tracker asks whether the round happened before requesting feedback.
3. Record **Explained SQL joins.** as Anil's feedback. The queue now asks for a recommendation. Add **Recommend advancing.** as a second note. Nila leaves the risk queue and stays in the roster with both notes. No message is sent.

## Find work and check later slots

**Voice feedback.** Open a past round → Record panel feedback → Dictate feedback. Choose a language first. Browser recognition may use a remote speech service. Use fictional notes, speak for up to 60 seconds, stop and correct the transcript before saving. Closing the form discards active dictation. Type instead if recognition is unavailable.

**Chat with Eve.** In a connected dashboard select a round, open Chat with Eve, then ask a follow-up. The chat is read-only. It starts with a limited selection of the candidate's latest rounds and open questions. Check generated claims against the original notes. Private recruiter notes are excluded from the supplied context. Closing the dialog, a record change, five minutes idle or eight turns ends the thread. Use the regular controls for edits and approvals.

**Monitor a calendar event.** Use the same database file and mode as the dashboard. Start a separate process with `node scripts/watch-calendar.mjs --google INTERVIEW_ID CALENDAR_ID EVENT_ID` and a read-only `GOOGLE_CALENDAR_ACCESS_TOKEN` for a test calendar. This polls just the mapped event every minute and updates the tracker. Stop with Ctrl+C. Renew credentials manually if access expires. Try `node scripts/watch-calendar.mjs --file i-imran demo fixtures/imran-calendar.json` on a fresh demo database for five-second file replay. A visible dashboard checks for changed calendar revisions every 30 seconds and offers a refresh without replacing an unsaved form.

Open **Record panel feedback** on a past round and type “Good guy, go ahead.” The local draft coach asks for a role-specific example. Try “Explained SQL joins. Recommend advancing. Do not advance.” It asks which recommendation stands. Saving preserves the original words and flags the conflict. A later clear recommendation from that panelist can resolve it. Only enter feedback the panelist actually gave.

**Insights** shows sample counts, gaps, repeated scores and median time to the first note. Timing includes the interview itself. Identical panelist names may be grouped together. **Manager brief → Open printable manager brief** opens an internal view with original panel notes and feedback questions. Print or save a PDF locally. Private recruiter notes and candidate correspondence are omitted. Anyone with access to the local app can read this report. Never send it to a candidate.

Open **Assistant** on any dashboard screen. **Who is waiting?** lists unresolved broken-link and offer-deadline risks. It does not monitor a live inbox. Try **Missing feedback**, **Pending drafts**, a candidate ID or “Why is Rohit at risk?”. Searches stay in the browser. Choose **Ask Eve** on one result for a validated question, or **Inspect evidence** to review a draft. Only the existing review flow can record delivery.

For a future manual interview choose **Reschedule**. Suggested later starts use one-hour slots on weekdays from 10:00 to 17:00 IST over the next seven days. They exclude candidate and panelist overlaps in the local roster. Confirm external availability before saving. A suggestion fills the form without moving the booking.

## Run the Eve agent

`npm run dev` starts Eve on loopback. Its default model uses a ChatGPT subscription selected in the Eve terminal through `/login`. On Windows x64 with a compatible GPU, you can also run entirely local model inference:

1. In PowerShell, run `./scripts/start-local-model.ps1 -Prepare` once. This fetches and verifies an approximately 2.5 GB Qwen3-4B model and a pinned llama.cpp Vulkan runtime. On subsequent launches omit `-Prepare`. Keep this terminal running.
2. In another terminal set `$env:RECRUITER_LOCAL_MODEL='1'`, then run `npm run dev`. Both the coordinator and feedback specialist use the local server.
3. Ask “Which interviews need Priyanka's attention today?” or “Get Rohit's candidate brief. Which observations support each panelist's view and what question should Arjun answer?” Review the source notes alongside model output.

**Example conversations** (illustrative wording)

- **Recruiter:** “Why is Vikram on the queue?” **Agent:** “Arjun appears free on the calendar. In team chat he said he will be on leave Thursday and Friday. Ask Deepa about coverage before changing the invitation.”
- **Recruiter:** “Prepare a reply to Imran.” **Agent:** shows Imran as the recipient and a logistical acknowledgement asking about Thursday availability. **Recruiter:** “Record the delivery.” Eve requests approval. The accepted action appears in the local outbox.

Keep the model and Eve terminals open. Start the dashboard in a third terminal with `npm run demo:ai` instead of `npm run demo`. It checks Eve at `http://127.0.0.1:2000` before listening. Override `EVE_AGENT_URL` if Eve printed a different loopback origin. Use the same mode and database file as Eve. Refresh an already open dashboard. A ready runtime still needs a working model.

**Ask Eve** in the manager brief is read-only and proposes one question. The dashboard labels a tracker fallback if the model supplies an unsuitable answer. For conversational scheduling, use the **Eve terminal**. Check each approval against the intended date, IST time, candidate, panelist and optional deadline. Deny any mismatch. Refresh the roster after each approved change.

Try these messages in one Eve session with a fresh demo database, checking the roster after each step.

1. “Schedule a Case study interview for new candidate Tara Desai, ID qa-742, role Data Analyst, panelist Dev Kale, Friday 11 December 2026 at 10:00 IST. No competing offer.”
2. “Move that interview to 15:30 IST on the same day.” If needed, give the full timestamp `2026-12-11T15:30:00+05:30`.
3. “Cancel that interview.” Deny first, verify it remains scheduled, then request cancellation again and approve.

## Features and commands

- **Tools and shared store** give the agent and web UI the same interview history, source evidence and action state. The feedback specialist can suggest a focused question from attributed notes.
- **Eve channel and human review** put the exact recipient and message in the approval prompt. The recruiter can also reject a stored draft in the dashboard.
- **Weekday 09:00 IST schedule** prepares the morning review. In development the scheduler is triggered manually. With Eve running locally on its default port, run `curl -X POST http://127.0.0.1:2000/eve/v1/dev/schedules/morning-review`.
- **Calendar import** accepts one explicitly matched Google Calendar event and updates SQLite. To rehearse a change after preparing Imran's draft, run `node scripts/import-calendar.mjs --file i-imran demo fixtures/imran-calendar.json`. For an authorized test calendar, `--google INTERVIEW_ID CALENDAR_ID EVENT_ID` reads that single event using a read-only access token. No calendar credentials are needed for fixture replay.
- **Checks** run with `npm test`, `npm run typecheck`, `npm run eval:offline`, and `npm run build`. The repository also includes a manually triggered GitHub verification workflow. For exact test results, see [TEST_REPORT.md](TEST_REPORT.md).
- **Scheduling stress test** runs with `node scripts/stress-intake.mjs 120026`. It compares 1,200 seeded scheduling operations against a separate in-memory model and retries every successful creation. Change the integer seed to explore another sequence. See [the pilot checklist](PROGRESS.md#recruiter-pilot) for the tested seeds and package checks.

## Settings

Environment variable names are **RECRUITER_DB**, **PORT**, **RECRUITER_LOCAL_MODEL**, **EVE_AGENT_URL** and, only for a live test calendar read, **GOOGLE_CALENDAR_ACCESS_TOKEN**. Use the process environment for the Node dashboard and CLI. Keep real credentials outside the project and submission.

[Product plan](PLAN.md) · [Architecture and contracts](INTERFACES.md) · [Design decisions](DECISIONS.md) · [Task owners](TASKS.md) · [Demo and judge questions](DEMO.md) · [Progress](PROGRESS.md) · [Handover](HANDOVER.md)
