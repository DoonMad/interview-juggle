# Verification

## Live scheduling rehearsal, 12 December 2026

Eve 1.11.0 and local Qwen3-4B used the same demo SQLite file as the dashboard. The test client checked approval inputs against the intended booking and read the dashboard snapshot before and after each decision. Tara Desai (qa-742) was recorded for 11 December at 10:00 IST, moved to 15:30 in the same conversation, kept scheduled on denial, then cancelled after a separate request and approval. No offer deadline or outbound action was recorded. A separate dashboard Ask Eve request returned an accepted question for Arjun about Rohit's concurrency evidence.

Earlier attempts omitted a move argument, guessed a round ID, proposed incorrect times or supplied an unsupported offer date. Incorrect previews were never approved. The tool now distinguishes old and new times, handles an empty optional deadline and supplies an IST receipt. Verify every approval against the original request. A successful rehearsal does not guarantee free-text accuracy.

67 Node tests, 46 scripted gates, type checking and build passed. Connected startup succeeded against live Eve and refused a closed port. The dashboard bridge is read-only. Scheduling used Eve's local client and simulated records, without external calendar writes or delivery.

## Checks and interpretation
- The Node tests use isolated SQLite data and local HTTP. They cover all six candidate cases, original sources, relative time, conflicting notes, stalled feedback, reminder limits, retries, rejected actions, changed calendar data, and rejection of incorrect origins and invalid inputs.
- The provider-free Eve eval starts a real Eve HTTP runtime with a scripted language model. This makes approval and tool-use assertions repeatable. It is separate from a real model quality test.
- The desktop browser checks exercised a 1440-pixel wide view and a 375-pixel mobile view with simulated delivery and seeded records. The Ask Eve UI checks also exercised unavailable service and stub responses. See the current dashboard preview in web/preview.png.
- A live local Eve session using Qwen3-4B on this machine returned both of Rohit's panelists, their verbatim observations and concurrency as the disputed skill. A subsequent rehearsal exposed a model-generated scheduling concern without source evidence. The source notes remain authoritative. Always distinguish a model-generated question from a panelist's observation.
- Calendar import uses an actual Google Calendar API event shape. Fixture import, denial, cancellation, mismatched IDs and replay were tested. The optional OAuth request was tested against a stub. We did not use a real calendar token.
- A clean private clone caught a TypeScript inference error after the schedule change. Adding a typed input contract fixed it. Fresh-clone type checking and Eve production build subsequently exited 0. The local build logs indicate no production sandbox provider was configured. The verified demo runs in Eve development mode on loopback.
- No public deployment or real candidate messaging was exercised. ChatGPT subscription login was not required on the local Qwen path. GitHub's CI is an opt-in manual workflow.

See the release checkpoint below for final command totals. Run from the repository root with npm ci, npm test, npm run typecheck, npm run eval:offline and npm run build.

## Live rehearsal, 12 December 2026
A complete six-candidate run used a loopback Qwen3-4B model and the actual dashboard HTTP endpoint. All six responses had the selected risk owner. Five model questions passed the wording checks. Ananya used the explicitly labeled tracker fallback. Responses took 0.9–14.3 seconds in that run, including a cold first request. This is one local fixture run, not an estimate of production accuracy or latency. The revised path displays the tracker evidence itself and only accepts a single focused question from the model.

A dependency audit flagged an older just-bash dependency chain. Moving from 3.6.0 to the compatible 3.6.4 patch removed those reported advisories. Both full and production npm audit returned zero known vulnerabilities at the time of verification. A tracked-file scan found no high-confidence credential signatures.

## Release checkpoint
At code revision 107303f a clean private clone completed npm ci, followed by tests under Node 26.15.0. All 22 domain, adapter and UI/HTTP tests passed. TypeScript exited 0. The offline Eve suite passed both evaluations and all 14 gates. The production build exited 0. The source-only ZIP was also generated from a clean checkout during release testing. The dependency audit found zero known vulnerabilities after the patch. The manually dispatched remote CI workflow has not been run.

The source ZIP for merge commit 7ecdea8 contained 70 entries. After extracting it into a fresh directory, the web entry point served HTTP 200, 30 interviews and six risks. ZIP SHA-256 is 47110b7a201718e0f1b4e2d9c5b6ba24b5b1eeff6b2672562a568936a1f66770. The final 57.92-second H.264 walkthrough was decoded with FFmpeg and visually checked at six sampled frames. Its interview writes were isolated from the main demo database.
## Stitch frontend redesign

The private [Stitch design](https://stitch.withgoogle.com/projects/4874410994912655899) informed the forest navigation, ivory surfaces, risk filters, and side-by-side feedback cards. The implementation pulls counts, quotes, recipients, and approval state from the tracker. The manager brief stays within the selected candidate. Small-screen details have an explicit back action that restores focus to the selected row.

The redesign passed all 22 Node tests, type checking, syntax checking, and Git's whitespace check. Playwright exercised the live app at 1440, 390, and 320 pixels, including severity filters, roster search, review and rejection, approval, the action log, saved feedback, mobile back navigation, reduced motion, and workspace retry. The Ask Eve loading, success, fallback, and error states used intercepted browser responses. The desktop queue preview was refreshed from the app.
