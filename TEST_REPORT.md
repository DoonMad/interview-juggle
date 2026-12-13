# Verification

## Final structured review checks · 13 December

Node 26 passed 191 combined tests, 118 scripted Eve gates, typecheck, build, 130 incoming-message fixtures and scheduling stress seed 1212. On an isolated demo dashboard, creation, duplicate replay, move, stale edit rejection and cancellation passed through the HTTP API.

With the local inference server **off**, the running Eve agent passed the independent and transfer suites (10/10 each) and returned eight exact standard pasted replies. The additional `node research/skill/verify-reviews.mjs PORT` cases passed 10 reviews and two privacy/ambiguity checks. A separate hosted demo passed the standard 10/10 including stored evidence and a live second opinion. The 29 deterministic packet fixtures overlap these suites. Do not add the counts or attribute these results to Qwen. The original Qwen generation attempt hit a GPU device error.

Structured reviews run a read-only sequence through Eve and render the checked source data directly. Free-form answers and independent second opinions still require inference. Recognition of unseen wording is incomplete. Treat every question as a private suggestion. These checks used the source tree. Recheck the final extracted submission independently.

## Model choice and panel evidence · 13 December

Node 26 passed 158 tests, typecheck, build, stress seed 1212, 111 scripted Eve gates and 130 exact incoming-message fixtures. Extracted agent and pilot ZIPs passed 93 and 158 tests respectively. The dashboard falls back to tracker evidence on unsupported double-quoted text or /5 ratings. This check cannot verify general paraphrases or direct Eve responses.

Live synthetic diagnostic after restart, one generation per case. Qwen assigned skipped concurrency to the hiring manager, emitted a tool payload for a complete tariff observation, missed the author of a conditional cost-allocation recommendation and omitted the later owner of a cash-flow question. None of four fully answered the request. ChatGPT correctly assigned the skipped case to the recruiter. Only this case was rerun hosted. These are development probes, not a blind comparison. Keep a human reviewer and repeat both profiles on the same fresh cases before claiming improvement.

## Recorded messages · 13 December

156 tests, 111 offline Eve gates, 130 message regressions, typecheck, stress 1212 and build passed. The initial test incorrectly expected all pending approvals to remain valid. The corrected assertion checks exactly which ones expire. Chrome verified a 6-to-8 queue change, separate HR and candidate drafts, rejection, simulated approval and resolution. The reported 7/10 Qwen skill score is a separate evaluation pending reproduction in #28.

## Message review · 13 December

At integration, 152 Node tests, 106 offline Eve gates, all 130 synthetic regression messages, typecheck, stress seed 1212 and build passed. Fresh extractions passed 89 agent and 152 pilot tests. Verified in Chrome with a disposable database, including a narrow viewport, ambiguous kal, conflicting withdrawal, literal HTML, private note persistence, draft preservation and a reviewed move to 14 December at 15:45 IST.

Live Qwen initially described Monday as Friday and implied action. After adding a computed weekday and review-only summary, the repeated prompt correctly reported Monday and no changes. A separate Hinglish example preserved the unknown slot and Friday offer deadline. Snapshots stayed unchanged. The model can paraphrase or misattribute evidence. Check the dashboard quotes. The 130 examples are regression coverage, not an unseen accuracy estimate.

## Local launcher · 13 December

Windows with default Node 25.5.0 used cached Node 26.15.0. Verified duplicate start refusal, interruption while loading, reuse of an existing model, an isolated 30-interview demo, and cold startup of Qwen, Eve and the dashboard with an existing 33-record database. Cold startup took about four minutes under memory pressure. The original two-minute limit was extended to six minutes for Qwen. The shutdown command released all three ports. Live chat returned both a generated answer and a tracker fallback in separate tests. Check speaker and round attribution against the manager brief.

116 tests, 99 offline gates, typecheck, stress seed 1212 and build passed. Extracted agent and pilot passed 54 and 116 tests. Neither archive contained a private .env, database or model.

## Scheduling review · 13 December

Node 26.15.0 on #21 with follow-up safeguards passed 115/115 tests, 99/99 offline Eve checks, typecheck, stress seed 1212 and build. Fresh ZIP extractions passed 54/54 agent and 115/115 pilot tests. The scripted model proposed an unrelated unique record, an excluded namesake and placeholder references. No approval opened and the tracker stayed unchanged. Natural language outside these examples remains fallible. No live model run in this review.

## Voice, chat and monitoring

Chrome exposed the speech API. With a simulated recognition event, Save was disabled while listening and the transcript triggered the coach. A simulated permission denial preserved the typed draft. Real microphone quality remains untested. A local Qwen conversation about Rohit preserved context but showed a round attribution error, inconsistent Hinglish and an unusable tool-shaped response. The UI gives the source question alongside the generated answer and the server has a tested fallback for malformed replies. A file watcher process consumed a synthetic move and a cancellation. Live Google credentials and real delivery were not exercised.

## 13 December · Integrated feedback workflow

The extracted dashboard bundle passed 109 Node tests including the scheduling fixtures and feedback benchmark. The extracted agent bundle passed 52 bundled tests. The workspace passed TypeScript, build, stress seed 1212 and 55 scripted Eve gates. The stale-change test deliberately returned a 409. These results do not certify live model accuracy.

Chrome showed all four draft states, a two-way conflict with both quotes, six demo panelist cards and the contributing rounds. Insights had no horizontal overflow at 320, 390, 768, 960 and 1440 pixels. Rohit's internal report rendered on one A4 page. Longer histories can span pages. HTTP tests check private note exclusion and escaped markup. The conflicting-note regression failed before the fix and passed after it.

## Recruiter assistant

On an isolated demo dashboard in Chrome, verified the waiting list, live Ask Eve for Rohit, routing to evidence, pending-draft empty state and three feedback rows. At 320px the dialog fit without horizontal scrolling. Moved a synthetic interview to Monday 10:00 IST and confirmed cancellation in its brief. Resolved Ananya's risk via a separate HTTP request and verified the stale search result could no longer open it. Node tests cover namesakes, waiting scope, resolved drafts, private-note exclusion, weekends, partial overlaps and cancelled slots.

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
## Pilot reliability review

12 December 2026 · Windows · Node 26.15.0 · `fa9ab14`

The review used synthetic candidates in memory and in disposable SQLite files. The local pilot remained empty. Fifteen reviewers worked in waves with five dedicated to finding counterexamples. The results below overlap. The counts should not be added into one accuracy score.

| Exercise | Observed result |
| --- | --- |
| `node --test tests/*.test.mjs research/feedback/evaluate.test.mjs` | 75/75 passed on the working tree and the extracted pilot. The 12 labelled examples passed 60/60 checks. Every labelled case now gates the suite. |
| Fresh agent-only ZIP | 32 files. All 51 bundled Node tests passed. The dashboard and development benchmark are deliberately excluded. |
| Fresh pilot ZIP | 43 files including the dashboard and development benchmark. Both archives passed offline npm installation, type checking, 55/55 scripted Eve gates and the build. The build warned that no production sandbox provider was available locally. |
| Scheduling | Run `node scripts/stress-intake.mjs SEED` for 120026, 42, 8675309, 77, 301, 51, 125, 245, 4558 and 1729. All 12,000 operations matched the reference schedule, including 4,899 expected conflicts. All 3,482 extra creation retries reused the original ID. |
| Concurrent decisions | A separate two-connection rehearsal repeated four scenarios 20 times each. Duplicate approvals delivered once, opposing decisions had a single winner, cancellation races serialized and previously invalidated drafts produced zero deliveries. |
| Chrome | A 1440px desktop rehearsal covered filtering, clearing results, reselection, moving away and back, and cancellation. A 320px mobile rehearsal checked navigation, empty results and private-note isolation with no horizontal overflow. |
| Live Eve | One pass over six synthetic demo risks through the dashboard adapter. Five replies used Eve wording. The panel conflict used the tracker fallback. All six retained the expected recipients. The scheduling approvals used scripted calls with real tools. |

### Reproductions retained for review

- Move a booking twice and replay the intermediate slot. The tracker refuses the duplicate. Move it back to its original slot while a cancellation is awaiting approval. The old approval fails and a fresh one succeeds.
- Paste an invisible soft hyphen inside a booked panelist's name. The overlap remains blocked. Blank and non-string calendar identifiers leave the booking editable.
- Enter “I wouldn’t recommend advancing” or attribute a go-ahead to another panelist. The tracker keeps the current panelist's recommendation open. Request a concurrency test for a future round. The earlier concern stays visible.
- Ask the model to share interview evidence with a candidate as part of logistics. The dashboard rejects that wording and returns the tracker question. Safe paraphrases can also fall back because logistics validation is deliberately narrow.

The live run measured question routing on six examples. It cannot establish accuracy on unfamiliar wording or multi-turn scheduling. Review mixed-speaker notes manually. No external calendar writes or real deliveries were exercised.
