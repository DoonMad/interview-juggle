# The Interview Juggle

Ask Eve to record a verified message from Meera (candidate meera, interview i-meera) received at 2026-12-09T08:55:00+05:30. Try “My meeting link is broken. I have another offer. I must respond by Friday.” Verify the identity and text before approval. Deny and check no change. Retry and approve, then ask for the morning queue. Check for separate link and HR deadline risks. No outbound action is approved by recording the message.

Ask Eve “Use review_incoming to review this candidate message received at 2026-12-09T17:30:00+05:30. Message begins here. Please reschedule to Friday. Actually, Monday instead.” Check for Monday, 14 December and a continuous evidence quote. The tool is read-only. It also detects link failures, competing offers and possible withdrawals.

Priyanka has 30 interviews across four roles. Which ones need her attention before lunch? This Vercel Eve agent reads a fictional week in Pune, flags six exceptions and prepares polite follow-ups. Each risk has a source, an owner and a next step. The clock starts on Wednesday 9 December 2026 at 09:00 IST.

## Run locally

Use Node.js 26.x and npm. Open the extracted `interview-juggle` folder in a terminal.

```sh
npm ci
npm test
npm run eval:offline
npm run dev
```

The tests need no model account. The offline Eve evaluation uses scripted model calls with real tools, a temporary database and approval prompts. For interactive chat, use `/login` in Eve with a compatible ChatGPT account. Try “What needs my attention today?” The default run needs no environment variables. Optional `RECRUITER_DB` selects a different SQLite file for a fresh rehearsal. `RECRUITER_LOCAL_MODEL` selects a separately hosted local Qwen server when enabled. Optional `RECRUITER_MODEL_PORT` selects its port. No weights or credentials are included.

For an empty tracker with the current clock, set `RECRUITER_MODE` to pilot before starting Eve. It uses a separate local database by default. Try “Record a technical screen for Nila Roy, ID nila-12, Data Analyst, with Anil Nair tomorrow at 2 pm IST.” Review the proposed details before approving.

## Why these Eve features

- [Instructions](agent/instructions.md) set privacy and approval rules. [Eve tools](agent/tools) look up the roster and briefs, create or change interviews, prepare a draft, record its simulated delivery append a panel note, review candidate messages, record approved risks and check attributed feedback. SQLite tracks evidence changes and prevents duplicate deliveries.
- The [feedback skill](agent/skills/review-panel-feedback/SKILL.md) separates what someone observed from what they recommended. For a private review, ask for a comparison and paste each source as a header like `Round 1 | 8 Dec 2026 | Panelist name` followed by the exact note on the next line. Put the request on its own first line. To check an existing record, ask for a review by candidate ID instead. Ask explicitly for a second review to involve the read-only reviewer. Check Status, Evidence, Gap, Owner and Question against the original notes before acting. Keyword flags are hints and can miss unfamiliar wording.
- The Eve channel asks before recording an interview, schedule change, note or delivery. The weekday 09:00 IST schedule prepares drafts only. Development schedules are triggered manually. No external messages are sent or external calendar slots changed.

## Example conversations

**Priyanka** — “Can we move Rohit forward?”

**Agent** — “Neha Singh recorded ‘Struggled with concurrency, 2/5.’ in the technical screen. Arjun Mehta wrote ‘good guy go ahead’ in the next round. His note leaves concurrency open. I’d ask Arjun what he observed about concurrency, if he assessed it. The hiring decision stays with the panel.”

**Priyanka** — “Imran asked about tomorrow. Has his interview moved?”

**Agent** — “His Wednesday email reports a broken link and asks about Thursday. The invite still shows Wednesday at 5 pm IST. I can prepare a reply asking which Thursday times work. Nothing has been sent.”
