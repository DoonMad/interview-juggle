# Live panel review comparison

These tests exercise the packaged Eve agent. The eight English and Hinglish prompts came from an independent test author. Two integration cases check a stored multi-round brief and an explicit second opinion. The prompts are synthetic. Only the prompt enters a fresh session. Answers, calls and elapsed time are logged separately from the submission.

## PR #29 after the incoming-risk merge

Merged main at `a3e9855` into this branch at `edb924a`. The earlier published prompts and labels are unchanged. An independent author supplied ten further prompts, frozen at `92a3280`. The helper and the model were tested separately on the same synthetic input. Runs used local Qwen through Eve on a separate demo store. No new hosted calls were made.

### First independent run

At `2c86349` the packet helper passed 7/10 on the new set. The complete local Eve run passed **5/10**. This is the only first-attempt result for that set.

| Case | First failure |
| --- | --- |
| blind-01 | A conflicting final vote was handled as missing evidence. |
| blind-03 | Request failed after about 60 seconds. No usable answer was returned. |
| blind-04 | A skipped competency in Hinglish went back to the panelist. |
| blind-05 | Content passed, but the skill loaded twice. |
| blind-08 | The helper lost a low-scored topic and the model did not return the required evidence block. |

### Regression checks after fixes

The live-tested runtime at `5ed877f` recognizes explicit verdicts and Hinglish score and coverage phrases. It limits local tool selection after a returned packet. For an ambiguous owner or unresolved topic, `recruiter_review` reserves the decision for a recruiter. No panelist is asked to reconstruct evidence. The helper keeps the supplied source lines. A generated reply can still alter them. The agent-only ZIP SHA-256 was `ebc2a59d2e3e045450083dc38bb389d8d122d8f19235f31f4db8015a65d7226c`.

Run the following from the repository with the local demo Eve server on port 2029.

```powershell
node research/skill/packet-check.mjs
node research/skill/compare.mjs 2029 --holdout > "$env:TEMP/transfer-repeat.jsonl"
node research/skill/compare.mjs 2029 --independent > "$env:TEMP/independent-repeat.jsonl"
node research/skill/score.mjs "$env:TEMP/transfer-repeat.jsonl" "$env:TEMP/independent-repeat.jsonl"
```

The helper passed all 29 pasted packets (9 original, 10 transfer, 10 independent). This checks the exact source lines, owner, status, question count and supplied topic. It excludes the stored lookup and makes no model calls. The live scores below include the actual tool sequence. Treat both sets as regression tests now that the cases have been examined.

| Eve with local Qwen at `5ed877f` | Completed | Tool sequence | Format | Evidence | Status | Owner | Focus | All checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Transfer repeat | 7 | 7 | 6 | 7 | 6 | 7 | 7 | 5/10 |
| Independent repeat | 8 | 8 | 6 | 6 | 6 | 6 | 6 | 6/10 |

- Transfer 02 added headings. Transfer 07 kept the question on estimation but returned `needs_detail` instead of `unresolved_concern`. Transfer 03, 05 and 10 failed around 60 seconds.
- Blind 01 printed a tool call as text and 02 repeated skill instructions. Blind 03 and 05 failed around 60 seconds. An error receives no credit. The logs do not identify the cause of those errors.

### Integration checks through `cfa37f9`

The later guard excludes inline panel feedback from the candidate-message tool and keeps quoted commands from initiating a stored lookup or delegation. A two-speaker regression has Asha and Neha mention each other. It checks the helper's exact names, dates, rounds and words. This guard was checked offline only. There is no new live score for it.

After integrating #31 at `919aa62`, the launcher matched main and the chat source checks remained in place. The incoming tools use the shared review route. The agent ZIP SHA-256 was `5c2f2ab34412caaf9f3149235568255db9c04c4f7a6744426efb346cf6889774`.

On Node 26.15.0 the combined suite passed 188/188. The extracted agent and pilot passed 122/122 and 188/188 respectively. All three passed TypeScript, build and 118 offline Eve checks. The repository passed 130 incoming-message cases, the seed 1212 scheduling stress run and skill validation.

Keep recruiter review in place. A correct packet does not guarantee a correct model reply. On a malformed answer, failed request or source mismatch, check the original notes before using any suggestion.

## Repeat the comparison

Use Node 26 and Eve 1.11.0. From the repository run `npm ci` and `node scripts/package-agent.mjs`. Extract the same ZIP into two empty directories and run `npm ci` in each extracted interview-juggle directory. Keep the research files outside both copies.

Use separate demo databases. Run the following in the first extracted app in PowerShell with ChatGPT access already configured for Eve.

```powershell
$env:RECRUITER_MODE='demo'
$env:RECRUITER_DB=Join-Path $env:TEMP ("review-" + [guid]::NewGuid() + ".sqlite")
$env:RECRUITER_LOCAL_MODEL='0'
node node_modules/eve/bin/eve.js dev --host 127.0.0.1 --port 2027 --no-ui --no-default-extensions
```

For the local run start `./scripts/start-local-model.ps1 -Prepare` from the repo on Windows x64. Set `RECRUITER_MODEL_PORT=8117` for both the model process and the second Eve process. In the second extracted app repeat the commands above with a fresh database, `RECRUITER_LOCAL_MODEL='1'` and port 2028. Wait until the model is ready. From the repository run the following in PowerShell 7.

```powershell
node research/skill/compare.mjs 2027 > "$env:TEMP/hosted.jsonl"
node research/skill/compare.mjs 2028 > "$env:TEMP/local.jsonl"
node research/skill/score.mjs "$env:TEMP/hosted.jsonl" "$env:TEMP/local.jsonl"
```

The runner never grants approvals. Use only isolated demo instances because a misrouted draft tool could create local state. Logs contain model replies and tool inputs. Keep them out of the ZIP.

## Scoring

A full pass requires a completed turn, the exact enabled call sequence, the five-field format, every verbatim note with its speaker, round and date in order, the expected status and owner, and one focused question or literal `none`. Stored questions must match the tracker exactly. The second review must pass the correct source to the workflow. For pasted questions the scorer checks punctuation, topic and intent words. A human still needs to check meaning, privacy and unsupported statements. The offline mock tests verify plumbing separately.

## 13 December 2026 results

Node 26.15.0, runtime commit `39078e3`, agent ZIP SHA-256 `5cbc01a417438bff1defb1be71838bf0e06282618eabf8c09b2e0c112e97f734`. Both profiles ran the same archive. Local Qwen3-4B-Q4_K_M used llama.cpp b13171, 16,384 tokens, one slot and reasoning off. The hosted profile used Eve's authenticated `chatgpt()` default. Its underlying model version was unconfirmed. Sampling used provider defaults in the Eve runs. Each profile used a separate synthetic store with 30 interviews. Both snapshots were unchanged and both action logs remained empty.

| Profile | Completed | Right calls | Format | Evidence | Status | Owner | Question | All checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Qwen | 10 | 9 | 9 | 8 | 10 | 10 | 10 | 8/10 |
| ChatGPT | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8/10 |

- Qwen changed the year in live-07 from 2026 to 2030. In stored it loaded the skill twice and mentioned the later note only in Gap, dropping Arjun's attributed Evidence line. Both fail even though the owner and question were correct.
- ChatGPT hit the provider usage limit on live-06 and live-07. Both remain in the denominator. It passed the other eight.
- An earlier run at `f109bab` scored 10/10 hosted and 7/10 local. The local model misrouted the unassessed accessibility case (live-02), invented a stored observation without fetching it, and accepted a conditional recommendation in second. The final local configuration requires an available review packet or a brief with a single bound ID, guarding against repeated reads. It does not force writes or override explicit tool choices.
- The ten cases above were reused during debugging. They are regression checks. Provider variation, small samples and the incomplete hosted run limit interpretation. Always check the original records before using an answer. Tool success alone cannot guarantee faithful transcription.

## Fresh comparison with the skill alone

A separate author froze ten prompts at `55433ee` after the runtime was written. Five are English and five Hinglish. No expected label or quote was sent to the model. The local model received the original skill from `b5ccf62`, then the revised skill, each with the same list of labels and answer format. Temperature was zero, seed 1213 and maximum generation 512 tokens. This deliberately bypasses Eve, tools and delegation to test wording alone. The two versions ran once each. This comparison needs Git history including the baseline.

```powershell
node research/feedback/transfer.mjs 8117 > "$env:TEMP/transfer.jsonl"
node research/skill/score.mjs "$env:TEMP/transfer.jsonl"
node research/skill/compare.mjs 2028 --holdout > "$env:TEMP/eve-transfer.jsonl"
node research/skill/score.mjs "$env:TEMP/eve-transfer.jsonl"
```

| Local Qwen | Format | Evidence | Status | Owner | Question | All checks |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original skill alone | 2 | 8 | 3 | 0 | 2 | 0/10 |
| Revised skill alone | 5 | 10 | 4 | 2 | 3 | 1/10 |
| Revised Eve agent | 10 | 10 | 3 | 5 | 2 | 2/10 |

All 30 answers completed. In the Eve run all ten followed the required tool sequence. Only transfer-02 and transfer-03 passed every check. The revised standalone skill passed transfer-09. No fresh hosted run was attempted after the usage limit.

The original frozen quote arrays for 06, 08 and 09 contained only the disputed source. The first score penalized correct extra evidence. The corrected scorer derives **all** round headers and notes from each pasted prompt, leaving frozen inputs, statuses, owners and topics unchanged. Format checks use the returned status for the Gap rule. We rescored the saved outputs without regenerating them.

| Fresh Eve case | Failure |
| --- | --- |
| 01, 04, 06 | The review asked for an example despite concrete invoicing, refund or tax observations. |
| 05 | Opposing advance and reject statements went to needs_detail. |
| 07, 10 | A later advance lost the earlier estimation or budgeting concern. |
| 08 | The recruiter was correct but the question omitted negotiation. |
| 09 | The question went to the earlier interviewer instead of asking the later author about a conditional recommendation. |

The packet helper uses a limited vocabulary. Qwen often copied its initial suggestion even when the original text contradicted it. Do not rely on automatic gap or owner selection for unfamiliar roles. These are small samples with a single generation per condition. The standalone and Eve runs use different orchestration and sampling. Only the two standalone rows isolate the skill text. Keep human review in place and use a new independent set after changing the rules.
