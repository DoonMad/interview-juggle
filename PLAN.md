# The Interview Juggle
Priyanka coordinates 30 interviews across four roles at a software company in Pune. Her morning starts with a short queue of interviews at risk. Each item explains the evidence, who can resolve it, and the next action she can review. Panelists supply observations and the hiring manager owns the decision.

## Acceptance criteria
- Reproduce the seven example tracker rows across six candidates, preserve Rohit's two rounds, and keep routine interviews visible.
- Surface leave, a missed feedback promise, partial and conflicting feedback, a broken link in Hinglish, and a competing deadline.
- Review a message with a named recipient, simulate approval or rejection, keep internal notes out of candidate replies, and survive retries.
- A teammate can run a local demonstration with fictional data. A provider login is an additional prerequisite for natural-language Eve sessions.

## Delivery
1. Agree on the core contract and invite Abdul to develop feedback evaluation independently.
2. Deliver a persistent tracker and recruiter UI in parallel with the Eve agent.
3. Exercise the normal entry points, review boundary cases and integrate on main.
4. Package source and a short README, record evidence and rehearse a three-minute demo.

One local Node process serves the recruiter UI. An Eve runtime uses the same domain module and SQLite data. Store only synthetic interview records. Send approved actions to a simulated outbox. External account integrations and production multi-user access are potential follow-on work.

## Sources
[IndiaMART problem 16](https://docs.google.com/document/d/1I2iA4vES4bjr1nqbpdcTTFoijHkgOE1oyvgSmabUWAs/edit) · [Eve](https://eve.dev/docs/getting-started)
