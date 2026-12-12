# Apoorva's handover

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
\n## Packaged artifacts\nThe [private draft release](https://github.com/DoonMad/interview-juggle/releases/tag/untagged-cd425e4c6488122dfd7a) contains the source ZIP for 7ecdea8, a 58-second MP4 walkthrough and captions. The video shows Priyanka approving Imran’s simulated reply, asking Eve about Rohit, and recording a fictional panel response. GitHub verified all three assets. Use the packaged source to reproduce this checkpoint. PR #5 merged and issues #2–#4 are closed. Abdul’s benchmark is tracked independently in #1.
