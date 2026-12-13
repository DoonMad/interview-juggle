# The Interview Juggle

Priyanka coordinates 30 interviews across four roles. This Eve agent helps her decide which interviews need attention, what evidence is missing and who can answer the next question. It leaves hiring decisions with the panel.

The demo starts on Wednesday 9 December 2026 at 09:00 IST with six risks in a fictional Pune hiring week. This ZIP contains the Eve agent. The separate recruiter dashboard is optional and is not included.

## Run the agent

Use Node.js 26.x and npm. Open the extracted `interview-juggle` folder containing `package.json` in a terminal.

```sh
npm ci
npm test
npm run eval:offline
npm run dev
```

The two checks are optional. Neither requires a model account. The offline evaluation uses scripted model calls, real tools and a temporary database. It exercises approvals and deliberately rejects stale bookings.

Start with the private review below. Structured reviews use a read-only workflow that preserves the tool result without asking a model to rewrite it. For conversational requests and independent second opinions, use `/login` in Eve with a compatible ChatGPT account. Hosted requests share context with the provider. Use fictional data.

## Two conversations to try

### 1. Which panelist should clarify the concern?

Paste this as a single message, keeping the line breaks.

```text
Review this panel feedback
Round 1 | 3 Dec 2026 | Neha Singh
Struggled with concurrency, 2/5.
Round 2 | 7 Dec 2026 | Arjun Mehta
good guy go ahead
```

**Expected reply**

```text
Status | unresolved_concern
Evidence | Neha Singh | Round 1 | 3 Dec 2026 | Struggled with concurrency, 2/5.
Evidence | Arjun Mehta | Round 2 | 7 Dec 2026 | good guy go ahead
Gap | The later go-ahead leaves an earlier concern open.
Owner | Arjun Mehta
Question | What did you observe about concurrency, if assessed?
```

Change the second note to `We did not assess concurrency. Advance.` The owner should now be Recruiter. Priyanka needs to arrange coverage because Arjun cannot supply an observation he never made.

### 2. Is the new interview time confirmed?

**Priyanka** — “Imran says his meeting link is broken. Has his interview moved? Prepare a reply for my review.”

**Example response** — “The tracker still shows Wednesday at 5 pm IST. Imran asked about Thursday. I’ve prepared a draft asking which times on Thursday work for him. Nothing has been sent.”

Check the recipient and wording before approving delivery. Declining leaves the draft pending. Delivery goes to a simulated local outbox. No real messages or calendar changes leave the app.

## Why these Eve features

- The [instructions](agent/instructions.md) and [tools](agent/tools) ground the morning queue in the roster, panel notes, imported calendar evidence and recorded candidate messages. A weekday 09:00 IST schedule prepares drafts only. Trigger it manually in development.
- The [feedback skill](agent/skills/review-panel-feedback/SKILL.md) separates observations from recommendations. The structured route checks attribution, conflicting votes and missed topics. Ask explicitly for a second review to involve the isolated reviewer. Unfamiliar wording can still be misread, so verify the evidence before acting.
- The Eve channel requests approval before recording interviews, schedule changes, panel notes, incoming messages or simulated delivery. SQLite keeps the history and prevents duplicate delivery.

## Configuration

No environment variables are required for the default demo. Optional settings are `RECRUITER_DB` for a separate SQLite file, `RECRUITER_MODE` for the empty live-clock pilot, and `RECRUITER_LOCAL_MODEL` and `RECRUITER_MODEL_PORT` for a separately managed local model server. The ZIP contains no credentials, model weights or saved recruiter records.
