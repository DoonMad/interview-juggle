# Candidate message extraction

Call `extractIncoming({text, receivedAt})` from `core/incoming.mjs` with one message and its ISO timestamp including a timezone. The function returns `{signals, questions}`. Each signal has exactly `{kind, quote, date}`. Each quote is a continuous substring of the original text, including capitalization and spacing. Render it as untrusted text. Questions are suggestions for the recruiter.

| Kind | What to review | Meaning of date |
| --- | --- | --- |
| broken-link | Candidate cannot use an interview link | Always null |
| reschedule | Candidate asks to change an interview | Requested new day in IST |
| offer | Candidate reports a competing offer | Response deadline in IST |
| withdrawal | Candidate wants to leave the hiring process | Always null |

The extractor has no access to the roster, mail or calendar. Keep identity confirmation, approval and all writes outside it. It returns at most one current signal per kind. For example, “Sir meeting link not working, kal kar sakte hain kya?” yields a link problem and a reschedule request with a null date and a question about the exact slot. No booking is implied.

Relative dates use the receipt day in India. Weekdays refer to the upcoming day. Same-day weekdays, ambiguous numeric dates, bare `kal`, missing deadlines and impossible calendar dates stay open. A missing or invalid clock prevents relative date resolution. A yearless day earlier than the receipt day needs clarification. Review contradictory signals together.

## Reproduce on Node 26

```sh
node --test tests/incoming.test.mjs
node research/incoming/evaluate.mjs --check
node research/incoming/evaluate.mjs --final --check
```

The first command exercises the contract, privacy boundaries, reversals and date handling. The other two run independent synthetic sets, first 25 English and 25 Roman Hinglish messages, then 10 of each. The default receipt time is 9 December 2026 at 09:00 IST. Each fixture may override it. The scorer takes one vote per message and kind. Precision is TP / (TP + FP), recall is TP / (TP + FN). Date and evidence counts use correctly detected kinds as the denominator, including null dates. An exact message requires all kinds, dates and evidence anchors to match. Question wording is outside these metrics. `--check` fails on any mismatch.

## Results

| First exposure | TP | FP | FN | Precision | Recall | Correct dates | Evidence anchors | Exact messages |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial 50 at `1665d03` | 41 | 1 | 3 | 97.6% | 93.2% | 39/41 | 41/41 | 44/50 |
| Fresh 20 with runtime `a61731b` and scorer `2d89c16` | 17 | 2 | 5 | 89.5% | 77.3% | 16/17 | 17/17 | 13/20 |

The test authors worked independently without seeing the extractor. The first 50 were frozen in `0a14495`. The second set was scored after the first round of fixes. To reproduce the second first-run score, use the complete tree at `2d89c16`. Omit `--check` when investigating errors.

The first run missed a quoted meeting-code error, retained a retracted withdrawal and mistook the original day for the requested one. The second run confused a portfolio link with an interview link, treated an offer that had not been made as real, and missed indirect withdrawals and a corrected deadline. See `en-07`, `en-13`, `hi-transit`, `final-en-05`, `final-en-08` and `final-hi-07`.

After inspecting and fixing those failures, both sets pass as regression tests, 70/70 messages with 66/66 expected signals. The samples are small and synthetic. The first-exposure numbers are the relevant estimates for unseen wording. These are extractor scores only. The rule set can miss unfamiliar transliterations, complex reported speech and indirect requests. Multiple interviews in one message cannot be assigned to different people or rounds by this schema. Keep a human review step even when all fields appear complete.
