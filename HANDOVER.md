# Apoorva's handover

Use `npm run start:chatgpt` for a hosted rehearsal with synthetic data. Stop with `npm run stop:local`. Use `npm run start:local` for offline Qwen. The agent ZIP defaults to Eve's ChatGPT login without shipping credentials. Judge model selection is unspecified. See TEST_REPORT.md for unresolved feedback failures. The narrated MP4 and English SRT are local in dist.

Rehearse the Meera example in README. Check the current submission form’s accepted formats with the organisers before uploading code. The local PDF and MP4 use fictional records. Delivery is simulated.

Abdul's #25 merged at 38b9fcc. Use Review message on the dashboard. Chat remains restricted to candidate briefs. Ask Eve “Use review_incoming to review this candidate message received at 2026-12-09T17:30:00+05:30. Message begins here. Please reschedule to Friday. Actually, Monday instead.” Check for Monday, 14 December and a continuous evidence quote. The tool is read-only. It also detects link failures, competing offers and possible withdrawals.

## Local launch

From the project folder run `npm run start:local`. Wait for Ready before opening http://127.0.0.1:4173. Allow several minutes on a cold machine. Run `npm run stop:local` in another terminal to close the three services. See [rehearsal steps](README.md#rehearse-the-demo). The local .env is private. Use the manager brief to verify chat claims, especially Neha's technical screen versus Arjun's technical round.

## 13 December · Scheduling safeguards

Rehearse “Cancel only ks-84's case study. Do not change ks-41.” with the two fictional Kavya Sen records in the offline evaluation. Verify the candidate, round and IST time before approval. If an ID is unclear, repeat it as “ID ks-84”. Reference checks are text rules and may need clarification. Both archives include the reference tests. Abdul owns incoming English and Hinglish extraction in #22. Keep candidate delivery simulated for the demo.

## 13 December · Voice, chat and event monitoring

Use the pilot ZIP for the dashboard. Rehearse Dictate feedback with fictional speech on the presentation laptop. Chat with Eve is read-only and may misattribute language or rounds. Show the tracker question alongside generated answers. A one-event watcher is available separately. The written brief makes connections optional. No specific scoring rule for live delivery was found.

## 13 December · Coach, insights and review

Abdul's #18 and #19 merged. Show the new coach under Record panel feedback, compare the attributed rounds in Rohit's printable manager brief, then expand an Insights card. A conflicting recommendation within one note remains an open question until clarified. The coach uses local text rules. The timing metric includes interview duration. The full dashboard is in the pilot ZIP. The agent ZIP is separate. Abdul has been asked to address the live scheduling preview errors in a separate PR.

## Overnight checkpoint · 12 December

Abdul's reliability PR #13 is merged. Try Assistant → Who is waiting? → Imran → Inspect evidence. For a live question use Ask Eve next to a result. Search runs locally and the dashboard cannot execute model-proposed writes. Reschedule a future manual round to preview later weekday options. Availability comes from this roster only. Use fictional data. See issues #14 and #15 for Abdul's coach and insights work and #16 for integration.

## Open the demo
Run the commands in README.md. The recruiter UI is on http://127.0.0.1:4173. On the original laptop a checksum-verified local Qwen model is under .local/model-runtime. That large machine-local directory is excluded from Git and the submission ZIP. For a fresh rehearsal point both the dashboard and Eve at a new RECRUITER_DB. The fixed clock keeps original examples reproducible.

## What Codex built
The AI coordinator and engineering agents implemented a 30-interview tracker, source-grounded risk queue, two-round feedback brief, recruiter actions, duplicate and stale-draft protection, weekday review, read-only Google Calendar event import and local model integration. Runtime evidence, limits and test results are in TEST_REPORT.md. The web dashboard is designed for a single trusted recruiter on loopback. Production use would require authenticated roles, live source operations and a real delivery system.

## Team status
- [Issue 1](https://github.com/DoonMad/interview-juggle/issues/1) is Abdul's independent AI/ML benchmark and PR. He has a separate branch. Check the live issue and GitHub invitation before attributing any work to him. His contributions can be merged separately from the MVP.
- [PR 5](https://github.com/DoonMad/interview-juggle/pull/5) integrates the AI-developed MVP. Git history records milestones and the Git committer name identifies the AI.
- Codex sent one onboarding email from Apoorva's personal account with the repository invitation, issue, contract, setup and reply instructions. An hourly check covers that thread and the private repository until roughly 13:27 IST on 12 December.
- The architecture, ownership, interfaces, and rationale are in PLAN.md, TASKS.md, INTERFACES.md and DECISIONS.md. Use PROGRESS.md for changes after this checkpoint.

## Final submission decision
Rehearse Imran and Rohit using DEMO.md. For a source ZIP run `node scripts/package.mjs` from the committed release checkout. The archive in dist/ contains tracked files at HEAD. Only Apoorva can approve final submission. Ask the organizers about the ZIP/file-type mismatch and the exact IST cutoff through an authorized channel. No public deployment is needed for the local demonstration.

## Verified checkpoint
On 12 Dec at 07:51 IST the invitation was still pending. No teammate commits or reviewable PR had arrived. All implementation milestones through 107303f were AI contributions. That revision passed 22 tests, type checking, 14 Eve eval assertions and the build on Node 26.15.0 in a separate checkout. Review the attached source ZIP before submitting and check issue #1 again for late contributions. On the original machine, local model startup took several minutes on the first load. Allow it to warm up before the presentation.

## Packaged artifacts

The [private draft release](https://github.com/DoonMad/interview-juggle/releases/tag/untagged-cd425e4c6488122dfd7a) contains the source ZIP for 7ecdea8, a 58-second MP4 walkthrough and captions. The video shows Priyanka approving Imran’s simulated reply, asking Eve about Rohit, and recording a fictional panel response. GitHub verified all three assets. Use the packaged source to reproduce this checkpoint. PR #5 merged and issues #2–#4 are closed. Abdul’s benchmark is tracked independently in #1.

## 11:30 IST team update

GitHub confirmed Abdul has write access, and he acknowledged the benchmark plan by email. Issue #1 is assigned to him. The branch still points to the MVP checkpoint, with his benchmark PR pending. The benchmark adds evaluation coverage and is independent of the working prototype. On the current main checkout, all 22 Node tests passed and type checking exited successfully.

Abdul added the benchmark checklist to PROGRESS.md in commit `8e56920`. The local checkout includes that documentation update.

## 12:28 IST coordination handover

Abdul opened [PR #7](https://github.com/DoonMad/interview-juggle/pull/7) for issue #1. On Node 26.15.0, the proposed merge passed 10 benchmark tests, 22 application tests, type checking, all 14 offline Eve checks, and the build. The [review](https://github.com/DoonMad/interview-juggle/pull/7#pullrequestreview-6311387821) requests a regression test for follow-ups that ask a panelist to share internal feedback with the candidate and a required assertion for the explicit unassessed case. Abdul received both in the existing email thread. PR #7 remained open at head `74af2f6` with no revised commits at the final check. Abdul separately recorded the review status in PROGRESS.md on main at `9056677`. The existing v1 source ZIP and video remain the verified demo assets.

## Recruiter workspace redesign

The `feature/stitch-redesign` branch contains the updated risk queue, roster, manager brief, action log, and approval dialog. It adds severity filters, side-by-side interview history, mobile detail navigation, and reduced-motion support. The tracker still supplies all evidence, owners, and action state. Use the refreshed screenshot in `web/preview.png` as the visual reference. The original video records the earlier v1 interface. See [the redesign verification](TEST_REPORT.md#stitch-frontend-redesign) for the checks and model-stub coverage.
