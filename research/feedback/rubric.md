# Feedback benchmark rubric

Evaluate one fictional panelist note at a time, with its role and round. The labels describe the information the panelist recorded. Hiring decisions stay with the hiring team.

## Role evidence

| Role | Examples of observations that count |
| --- | --- |
| Backend SDE-2 | Explained a locking or concurrency trade-off, reproduced a race condition, or described when an index would help a query. |
| Frontend SDE-1 | Reproduced a rendering or state bug, explained the fix, or described a specific accessibility or UI test. |
| Data Analyst | Validated a SQL join, checked missing data, explained a statistical assumption, or identified how it affected a finding. |
| Engineering Manager | Described a concrete coaching intervention, an incident decision, or a prioritization trade-off and its result. |
| HR round | Recorded a specific, role-related observation from a structured question or a concrete example of how the candidate handled a workplace situation. |

An observation should name the competency and what the panelist saw or heard. A skill-specific assessment such as “weak stats” is limited but counts as evidence, as does an observed struggle. A numerical score, vague praise, or a scheduling detail alone leaves skill evidence missing.

## Reference labels

Read the original wording, including negation and qualifiers. Apply the first matching row.

| What the note contains | `status` |
| --- | --- |
| An observed skill and an explicit recommendation | `usable` |
| No observed skill, with explicit wording that the competency was unassessed | `unassessed` |
| No observed skill, with no explicit indication that it was unassessed | `needs_detail` |
| An observed skill, with the recommendation absent or withheld | `needs_recommendation` |

- `missing` contains `skill_evidence` and/or `recommendation` when those items are absent. An explicitly unassessed competency still has no observation. An empty array means both items are present.
- `recommendation` is the panelist's explicit `advance`, `hold`, or `decline`, or `null` when absent or withheld. “Go ahead” maps to `advance` even when the note needs detail. “No hire” maps to `decline`. “Not ready to recommend” leaves the value `null`. A score, a criticism, or a possible next step contingent on another review also leaves it `null`.
- `evidenceQuotes` contains exact, case-sensitive substrings of `raw` for the observation, explicit non-assessment, recommendation, or relevant score. Preserve qualifiers such as “did not assess,” and keep mixed-language evidence in its original wording. A translation can explain a quote after the fact.

## Score and acceptable variation

Check status, the set of missing fields, recommendation, and evidence separately. Evidence earns credit for matching the source verbatim and covering the labelled claims. Extra exact words around an evidence phrase are acceptable if they preserve the claim. For example, both “Struggled with concurrency” and “Struggled with concurrency, 2/5.” cite the same observation. When the score is a labelled claim, the selected quotes must also cover “2/5.” The starter cases use a consistent set of evidence anchors so the offline baseline is reproducible.

“Strong SQL, weak stats, 3/5.” records both observations even though the overall recommendation is absent. “Did not assess concurrency” records the scope of the interview. “Struggled with concurrency” records an observed weakness. A Hinglish note can contain either kind of evidence. Read the complete clause before deciding which label applies.

## Follow-up in the manager brief

Keep each Rohit quote attached to its original panelist and round. Grade quote fidelity, intended panelist, and supported competency independently. In the seeded case, the recruiter needs one focused question for Arjun about the open concurrency concern. A question addressed to Neha fails the recipient check. An availability or scheduling question fails the competency check. A focused paraphrase or a question asking whether concurrency was assessed is acceptable when it stays within the tracker evidence and goes to the correct owner.

## Original baseline at 74af2f6

Run `node --test research/feedback/evaluate.test.mjs` from the repository root. The baseline uses the tracker's keyword-based note assessment and simple rules to extract the recommendation and quotes. The runner scores five checks per note. An exact case passes all five.

| Metric | Passed |
| --- | ---: |
| Exact cases | 8/12 |
| All checks | 52/60 |
| Status | 10/12 |
| Missing fields | 10/12 |
| Recommendation | 11/12 |
| Quote fidelity | 12/12 |
| Quote coverage | 9/12 |

The baseline treated “We could advance to the final round if a second reviewer confirms the result” as a firm `advance`. The expected recommendation is `null` because the panelist left the decision contingent on a second review. It also missed a Hinglish rendering observation, omitted the source phrase for a withheld recommendation, and extracted `4/5` without the words identifying it as an agenda count. Verbatim quotation alone can still lose relevant context.

The original five follow-up probes passed against the production reply validator with a stubbed Eve client. The 12 fictional notes measure this rules-based baseline on a small fixed set. Live model behavior and generalization to other interview notes remain unmeasured.

## Review revisions

The revised extractor retains question marks and keeps withheld recommendations, conditions and fractions in their source clauses. With the original tracker it scores 10/12 exact and 54/60 checks. Status and missing fields each score 10/12, recommendation and coverage each score 11/12, and fidelity scores 12/12. With the proposed tracker changes the same cases score 12/12 and 60/60. These are results on development fixtures, not estimates of live model accuracy.

The unassessed concurrency case must retain the negative wording, missing skill evidence and explicit hold. The six reply probes separately test attribution, topic, question count and the intended audience. Even a correctly addressed question about concurrency must fall back to the tracker if it asks the panelist to share internal feedback with the candidate. The sixth probe exposes the original runtime bug until the companion fix lands.
