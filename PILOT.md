# The Interview Juggle · local pilot

**Choose the demo model on Windows.** After setup, use `npm run start:chatgpt` for the dashboard and Eve with your ChatGPT subscription. This skips Qwen and overrides the local model flag for the launched processes only. AI requests send interview context to the provider and count against account limits. Use fictional records. If sign-in is needed, stop the launcher, run `npm run dev`, enter `/login`, then exit and relaunch. Switch with `npm run stop:local` followed by `npm run start:local` for local Qwen. There is no automatic provider switch.

Select Meera’s interview and click **Review message**. Verify the sender, round and receipt time in IST. Try “My meeting link is broken. Kal interview reschedule kar sakte hain? I have another offer. I must respond by Friday.” Check the quotes, offer deadline and clarification for “kal”. **Record message & update queue** shares evidence with Eve and the manager brief, raising one candidate follow-up and one HR deadline. **Mark message resolved** closes the selected message risk. Saving evidence privately leaves the queue unchanged. No inbox monitoring, booking changes or sends happen during ingestion.

Use this workspace to rehearse one recruiter's day with fictional records. It stores data on this computer. Use synthetic names and notes while evaluating it. Anyone with local access to the workspace can read the records. The pilot has no accounts, encryption at rest or retention controls.

## One-command Windows demo with Qwen

On Windows x64 with Vulkan and Node 26, run `npm ci`, copy `.env.example` to `.env` if absent, then run `.\scripts\start-local-model.ps1 -PrepareOnly` once in PowerShell (about 2.5 GB). Run `npm run start:local`, wait for **Ready** and open http://127.0.0.1:4173. Use `npm run stop:local` from the same folder in another terminal to stop all three services. To use an empty live-clock workspace, set `RECRUITER_MODE=pilot` with a fresh database file before starting.

## Start an empty workspace

Install Node.js 26.x. From the extracted interview-juggle folder run

```sh
npm run pilot
```

Open **http://127.0.0.1:4173**. Look for **Local pilot**. The tracker works without model credentials or an install step. Stop it with Ctrl+C. Restart from the same folder to reopen `.local/pilot.sqlite`. For another rehearsal, set `RECRUITER_DB` to a new filename. The separate `npm run demo` command uses the fixed fictional week when no environment overrides are set.

## Try a five-minute rehearsal

1. Select **New interview**. Enter Nila Roy, candidate ID `nila-12`, Data Analyst, Case study, panelist Anil Nair. Choose a time two days ago in IST. Save and open the queue. The tracker asks whether the round took place before chasing feedback.
2. Open the round and choose **Record panel feedback**. Paste “Explained SQL joins.” Save it. The next question should ask Anil for his recommendation. Add “Recommend holding.” as a second panel note if that is what he said. The original quote remains in the history.
3. Under **Manager brief**, save “Call after 4 pm” as a private recruiter note. Only the local dashboard shows it for this round. Panel notes feed the risk checks and can reach the model. Private notes stay out of the Eve tools, evidence and drafts.
4. Add another interview using the existing candidate picker. Choose Final with Mira Shah two days from now and enter tomorrow as the competing offer deadline. Check the HR warning. Try a second booking with Mira 30 minutes later. The tracker should refuse the overlap and preserve your entries.
5. Prepare a draft from the queue, then move the future round. The earlier draft becomes stale. Review the revised evidence before approving another action. Approvals record a simulated delivery locally. No email or calendar invitation goes out.

A candidate ID belongs to one name and role. Use a new ID for a separate application. Each slot lasts one hour and has one panelist. Panelists are matched by normalized name. Offer deadlines are entered per round. Refresh after clock changes or edits made through Eve. Only future manual rounds can be moved or cancelled. Keep the database out of shared archives.

## Review feedback and changes

Use **Dictate feedback** with fictional notes only. Browser speech recognition may send audio to a provider. Correct the transcript before saving. **Chat with Eve** supports follow-up questions in connected mode and cannot approve actions. Review the original notes for accuracy.

Set `RECRUITER_MODE=pilot` in a separate watcher terminal, share the same database path and run `node scripts/watch-calendar.mjs --google INTERVIEW_ID CALENDAR_ID EVENT_ID` with the read-only test calendar token. Use only an authorized pairing. The watcher applies changes to the local tracker. It never writes to Google Calendar.

## Connect Vercel Eve if needed

The local draft coach runs while typing panel feedback. **Insights** shows panel-level counts with expandable contributing rounds. **Manager brief → Open printable manager brief** creates an internal report with original panel notes. Review before printing and never send it to candidates. Private notes stay out of this view. This pilot has no role-based access controls.

From the same folder in another PowerShell terminal run

```powershell
npm ci
$env:RECRUITER_MODE = 'pilot'
npm run dev
```

Use `/login` in Eve for interactive model access. If you set a custom database path, use it in both terminals. Ask “Which rounds need follow-up?” or “Show the brief for nila-12.” Check the ID, time and recipient in each approval prompt. To enable **Ask Eve** for a tracked risk, set `EVE_AGENT_URL` in the dashboard terminal to the local origin printed by Eve, then restart the dashboard. The model may receive candidate and interview evidence. Keep using synthetic data.

## Verify and measure

With dependencies installed, run

```sh
node --test tests/*.test.mjs research/feedback/evaluate.test.mjs research/scheduling/cases.test.mjs
npm run typecheck
npm run eval:offline
npm run build
```

The offline Eve checks use scripted responses. For a usability trial, give recruiters comparable fictional schedules to review with their usual method and with this workspace. Alternate which method goes first. Record time to find the urgent interviews, missed risks, incorrect recipients, unsupported claims, private-note disclosures and edits per draft. Check the original notes for every finding. Investigate every attribution or disclosure error before expanding the pilot.
