# Ownership

13 December — Codex implemented message risk tracking and prepared the demo. Abdul owns the unseen feedback skill comparison in #28. Apoorva owns the presentation rehearsal and confirmation of the code handoff channel.

| Work | Owner and branch | Priority and estimate | Deliverable and check |
| --- | --- | --- | --- |
| Core and persistence | Codex AI for Apoorva, feature/core-platform | P0, 1–2 h | Implement core/ behind INTERFACES.md. Exercise domain cases, approval, stale data and duplicate events with node --test tests/core.test.mjs. Depends on fictional tracker. |
| Recruiter UI | Codex AI, feature/core-platform | P0, 1–2 h | web/ consumes the core contract. Exercise queue, brief, feedback and approve/deny through HTTP and UI. |
| Eve runtime | Codex AI, feature/core-platform | P0, 1–2 h | agent/ consumes core methods. Verify discovery, build, schedule and available runtime. |
| Feedback evaluation | Abdul Malik, feature/ai-ml | P1, 60–90 min | research/feedback/ per INTERFACES.md. Run its Node tests, share results and raise a PR. Independent of app installation. Awaiting acknowledgement. |
| Integration and demo | Codex AI, feature/core-platform | P0, 1 h | Verify fresh install and normal flows, package, report tests and limitations. Depends on the three core components. |
| Submission | Apoorva, after return | P0, 10–15 min | Review demo, check organizer's accepted upload format and deadline, approve or submit. |

## 07:51 IST checkpoint
Core, UI, calendar import, model integration, offline evals and live-model rehearsal are complete on PR #5. A clean clone passed the Node 26 release checks. Codex owns release packaging and the demo walkthrough. Abdul's issue #1 remains open, and his branch is independent. No acknowledgement or benchmark PR has been observed. Apoorva retains the final submission decision.
