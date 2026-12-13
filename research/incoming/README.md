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
node research/incoming/evaluate.mjs --review --check
```

The first command exercises the contract, privacy boundaries, reversals and date handling. The three synthetic sets contain 25, 10 and 30 messages per language respectively. The default receipt time is 9 December 2026 at 09:00 IST. Each fixture may override it. The scorer takes one vote per message and kind. Precision is TP / (TP + FP), recall is TP / (TP + FN). Date and evidence counts use correctly detected kinds as the denominator, including null dates. An exact message requires all kinds, dates and evidence anchors to match. Question wording is outside these metrics. `--check` fails on any mismatch.

## Results

| First exposure | TP | FP | FN | Precision | Recall | Correct dates | Evidence anchors | Exact messages |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial 50 at `1665d03` | 41 | 1 | 3 | 97.6% | 93.2% | 39/41 | 41/41 | 44/50 |
| Fresh 20 with runtime `a61731b` and scorer `2d89c16` | 17 | 2 | 5 | 89.5% | 77.3% | 16/17 | 17/17 | 13/20 |
| Review 60 with runtime `1df1355` and scorer `2386ff5` | 46 | 4 | 10 | 92.0% | 82.1% | 38/46 | 40/46 | 37/60 |

The test authors worked independently without seeing the extractor. The first 50 were frozen in `0a14495`. The second set was scored after the first round of fixes. To reproduce the second first-run score, use the complete tree at `2d89c16`. Omit `--check` when investigating errors.

The first run missed a quoted meeting-code error, retained a retracted withdrawal and mistook the original day for the requested one. The second run confused a portfolio link with an interview link, treated an offer that had not been made as real, and missed indirect withdrawals and a corrected deadline. See `en-07`, `en-13`, `hi-transit`, `final-en-05`, `final-en-08` and `final-hi-07`.

For the review set, two new authors worked separately without seeing the rules or other cases. Run `node research/incoming/evaluate.mjs --review` at `2386ff5` to reproduce the original PR result. English precision and recall were 96.3% and 92.9%. Hinglish precision and recall were 87.0% and 71.4%. In `review-hi-12` an extended deadline was missed. In `review-hi-21` a link that had started working was still flagged. In `review-en-23` the shared month in “15 or 16 December” led to a single inferred date. The first deadline fix at `d23e848` also missed two valid time-qualified deadlines, reducing exact matches to 35/60 before further changes.

After inspection and corrections, all three sets pass as regressions, 130/130 messages with 122/122 expected signals. The samples are small and synthetic. Use the first-exposure numbers to judge unfamiliar wording. These are extractor scores only. The rules can miss unfamiliar transliterations, complex reported speech and indirect requests. The schema cannot assign multiple interviews to different people or rounds. Keep a human review step even when all fields appear complete.
