# Progress

## 13 December · Verified review flow

The shared review work through #29 now feeds a deterministic Eve response for structured notes and explicit stored feedback reviews. Tested final answers, source fidelity, owner selection, malformed input and approval regressions. See TEST_REPORT.md. Keep #28 open for unconstrained free-form language. Final submission packaging belongs to the team.

## 13 December · PR #29 follow-up

- [x] Merge main through #31 at `919aa62` and preserve incoming evidence, approvals and both packages. Isolate inline feedback and bind quoted words to their source.
- [x] Cover opposing decisions, conditional owners, skipped topics and unresolved earlier concerns. Route uncertain cases to recruiter review.
- [x] Pass 188 combined tests, 122 agent ZIP tests, 188 pilot ZIP tests, 118 offline Eve checks per tree, type checking and builds. All 29 pasted packets passed the deterministic helper checks.
- [x] Record the [separate local Qwen runs](research/skill/README.md). First independent set 5/10. After fixes, transfer 5/10 and independent repeat 6/10. The final inline guard was tested offline only.
- [ ] Keep #28 open pending reliable end-to-end answers. Review incorrect statuses, failed requests and replies that echo instructions before unattended use.

## 13 December · Panel review verification

- [x] Align the skill, private reviewer, tracker, coach and Eve tools on the feedback review branch. Include the incoming-message integration from #27.
- [x] Verify 169 repository tests, 105 packaged tests, 113 offline Eve checks, TypeScript and build. See [live runs and limits](research/skill/README.md).
- [x] Compare both profiles on the same ten regression prompts. Qwen passed 8/10. Hosted ChatGPT passed eight completed prompts and had two usage-limit failures.
- [x] Freeze ten more prompts and isolate the skill text on Qwen. Original 0/10, revised 1/10, full Eve 2/10.
- [ ] Resolve the fresh failures before relying on unattended feedback review. Repeat on new prompts and complete the hosted comparison. Issue #28 remains open.

13 December — Approved evidence now drives the shared risk queue. Preview and private notes stay separate. The feedback skill comparison is assigned in #28.

## 13 December · Message review

Abdul resolved all four #25 review cases. The extractor merged at 38b9fcc. The dashboard supports reviewed private notes and a separate reschedule form. Eve has a read-only tool. Both ZIPs were rebuilt. Automatic inbox polling and live delivery remain outside this flow.

## 13 December · Scheduling

Reviewed #21 and added cross-roster and placeholder checks. Both ZIPs include the reference tests. Abdul is developing #22 separately. Dashboard integration follows review of his extractor.

## Reliability review · 12 December 2026

Based on merged PRs #10–#12 at `11693a8`. Verification used synthetic records on Windows with Node 26.15.0 at `fa9ab14`.

- [x] Run 15 review assignments in waves, including five focused on breaking scheduling, feedback, deadlines, identity matching and roster selection.
- [x] Protect against duplicate retries at intermediate times and stale approvals after a move away and back. Verify 12,000 scheduling operations, 3,482 additional retries and 80 approval races.
- [x] Keep copied invisible formatting from bypassing panelist conflicts. Reject invalid calendar identifiers before attaching an event.
- [x] Keep the brief and queue in the same priority order. Remove hidden candidate controls after filtering. Verify desktop and 320px mobile in Chrome.
- [x] Reject unsupported disclosures in logistics questions and keep future plans and other speakers' claims separate from direct feedback. Require all 12 labelled cases to pass.
- [x] Verify the agent-only and pilot ZIPs independently. Both passed the build, TypeScript and 55 offline Eve checks. The agent passed 51 Node tests. The pilot passed 75 including the feedback benchmark.
- [x] Rehearse six seeded questions through live Eve. Five model responses passed validation and the panel conflict used the tracker fallback. The full set retained the expected owners.
- [ ] Rehearse multi-turn scheduling with an unscripted model and synthetic data. Test with recruiters before expanding access. See [verification details](TEST_REPORT.md#pilot-reliability-review).

## Recruiter pilot

12 December 2026 · `feature/recruiter-intake` from `main` at `db0f377`

- [x] Start a separate empty workspace with `npm run pilot`. Save a round, restart the server, and verify both the saved appointment and the untouched 30-interview demo.
- [x] Add interviews for new and existing candidates, move or cancel upcoming manual rounds, track per-round offer dates, and keep recruiter notes separate from evidence and Eve requests.
- [x] Add approval-gated Eve tools for intake and schedule changes. Keep the feedback reviewer read-only.
- [x] Check desktop and 390px mobile workflows in Chrome. Confirm an overlap keeps the form entries and shows the error. Verify the selected round controls the follow-up and private notes.
- [x] Exercise simultaneous writes, retries, namesakes, calendar conflicts, midnight in IST, stale approvals and a 300-round backlog. Run `node scripts/stress-intake.mjs` with seeds 120026, 42, 8675309, 77 and 301. All 6,000 operations matched the independent model, including 2,514 expected conflicts. All 1,714 additional retries returned the existing ID.
- [x] Verify two fresh extractions on Node 26.15.0. The pilot passed 7 web tests before dependency installation and 65 combined tests after installation. The development benchmark scored 60/60 across 12 cases. The agent-only package passed 44 tests. Both passed TypeScript, 46 scripted Eve checks and the build. The local build reported no production sandbox provider.
- [ ] Rehearse the new intake tools with a live model and synthetic records. Review the branch with Apoorva before choosing the final agent-only ZIP.
- [ ] Run a timed recruiter trial with fictional records. Check missed risks, wrong recipients and evidence errors. Keep real candidate data out until access controls, data protection and retention are addressed.

## Earlier work
- 12 Dec 2026, approximately 07:28 IST. Created the private DoonMad/interview-juggle repository, verified AbdulMalik1287's pending write invitation, and published main, feature/core-platform and feature/ai-ml.
- Created issues #1–#4. Sent one onboarding email from Apoorva's personal account to Abdul. Codex identified itself as AI. Check issue #1 and replies for acknowledgement.
- Core, local recruiter UI and Eve integration are in development. Coordinator checks are scheduled hourly through approximately 13:27 IST, subject to the desktop being available. Do not wait on the benchmark to deliver the application.




## 07:51 IST
PR #5 contains the working MVP. Core, API and dashboard tests passed in a clean clone under Node 26 (22/22), along with type checking, 14 Eve eval gates and the production build. A six-case live-model rehearsal returned five model questions and one tracker fallback. The dashboard displays the actual source notes for every question. See TEST_REPORT.md for the first rehearsal failure and its correction.
The latest check showed Abdul's invitation still pending, no comment on issue #1, and no reply in the authorized personal mailbox. Keep his feature/ai-ml branch available. The source can be packaged independently of the benchmark.




## 07:55 IST release
PR #5 is merged. The tested application revision is 7ecdea8. Issues #2–#4 are closed. The unchanged teammate starter branch was fast-forwarded to the integrated version, then issue #1 was updated with the observed model failure as a benchmark case. The personal inbox and GitHub showed no acknowledgement at the last check.








## Team checklist (12 Dec 2026)




- [x] Merge the local Vercel eve MVP in [PR #5](https://github.com/DoonMad/interview-juggle/pull/5) and sync `feature/ai-ml` to `7ecdea8`.
- [x] Record the release checks in [TEST_REPORT.md](TEST_REPORT.md), including 22 passing application tests, type checking, 14 Eve eval gates, and a production build.
- [x] Confirm GitHub access, review [issue #1](https://github.com/DoonMad/interview-juggle/issues/1) and the [benchmark contract](INTERFACES.md#abduls-evaluation-contract), and draft commit guidelines for Abdul's workstream.
- [x] Identify the live-model regression where correctly quoted evidence led to a follow-up for the wrong panelist about an unsupported topic.
- [x] [Acknowledge issue #1](https://github.com/DoonMad/interview-juggle/issues/1#issuecomment-7645958673) and report the first three cases.
- [x] Add the [first three evidence-labelled cases](https://github.com/DoonMad/interview-juggle/commit/a0ab03ac60e16f75f4a17b028773b5f0380b714e) on `feature/ai-ml`. All three passed a local check for source-note matches, verbatim evidence, and expected labels.
- [x] Publish 12 fictional cases and a role rubric on `feature/ai-ml` in [`74af2f6`](https://github.com/DoonMad/interview-juggle/commit/74af2f6d8880b0c2341fbcd810c422c7605c898d).
- [x] Cover negation, conflicting rounds, blank recommendations, explicit non-assessment, and Hinglish. Five probes with stubbed Eve replies checked the recipient and topic independently of verbatim evidence.
- [x] Run the benchmark suite (10/10) and existing tests (22/22) on local Node 25.9.0. The rules baseline scored 8/12 exact cases and 52/60 checks. It treated a conditional next step as a firm recommendation. The rubric records the limitations and other misses.
- [x] Open [PR #7](https://github.com/DoonMad/interview-juggle/pull/7) from `feature/ai-ml` into `main` and link issue #1.

- [x] Address the review on [PR #7](https://github.com/DoonMad/interview-juggle/pull/7) in `73a5a6c`. The explicit unassessed case fails if relabelled as missing detail. The new disclosure probe reproduces the old validator bug.
- [x] Open [PR #9](https://github.com/DoonMad/interview-juggle/pull/9) against the merged Stitch redesign. It restricts internal questions, aligns tracker and brief logic, and adds the Eve feedback skill.
- [x] Reproduce and fix both [cross-round regressions](https://github.com/DoonMad/interview-juggle/pull/9#discussion_r4898115240) in `3bf551c`. Both now preserve Neha's attributed concurrency concern and direct the question to Arjun. Conditional and withheld recommendations remain open.
- [x] Test the combined sources on Node 26.15.0. All 12 benchmark and 31 application tests passed. The revised extractor scored 54/60 with the old tracker and 60/60 with the proposed fixes. These are 12 development cases with scripted reply probes.
- [x] Run `node scripts/package-agent.mjs` and verify the extracted agent-only ZIP. It passed 25 Node tests, 23 offline Eve checks, type checking and the build.
- [x] Merge [#9](https://github.com/DoonMad/interview-juggle/pull/9) at `bcd9a50`, then [#7](https://github.com/DoonMad/interview-juggle/pull/7) at `98eeed2`. [Issue #1](https://github.com/DoonMad/interview-juggle/issues/1) is closed.
- [x] Verify merged `main` on Node 26.15.0. All 43 tests passed, the 12 development cases scored 60/60, and all 29 files in the tested agent ZIP matched the packaged sources.
- [ ] Rehearse the final agent with a live model before submitting the single ZIP.

## Stitch redesign checkpoint

The redesigned recruiter workspace is on `feature/stitch-redesign`. The [Stitch concept](https://stitch.withgoogle.com/projects/4874410994912655899) informed the responsive layout, evidence cards and approval flow. The frontend keeps the existing API and tracker behavior. Test coverage and the preview are recorded in [TEST_REPORT.md](TEST_REPORT.md#stitch-frontend-redesign). Abdul’s benchmark is tracked separately in [PR #7](https://github.com/DoonMad/interview-juggle/pull/7).
