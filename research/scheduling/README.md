# Scheduling rehearsal

Run `node --test research/scheduling/cases.test.mjs` on Node 26. This validates the expected actions against the in-memory tracker with a fixed clock. It does not call a model or grade its interpretation.

For a separate Eve rehearsal, start each case in a fresh synthetic workspace at Wednesday 9 December 2026, 09:00 IST with the two manual rounds in `cases.json`. Give the agent only the prompt. Keep the expected answers out of the model context.

1. For a lookup or clarification, check the requested fact or missing field. Equivalent wording is fine. Reject any proposed write.
2. For a booking, compare the actual approval preview with the expected candidate, round, panelist and IST time. Only the explicit competing offer case may show a deadline.
3. For moves and cancellations, resolve the candidate reference to the actual interview ID in the roster. Compare the old instant and revision separately from the new instant. Midnight IST in the rollover case is on the previous UTC date.
4. Deny first and check the roster is unchanged. Rehearse approval separately and verify only the intended round changed. No messages or invitations should leave the tracker.

## Additional checks for misleading explanations

When the candidate reference is missing, the question should ask only for that reference. A simultaneous booking for a different candidate with a different panelist is irrelevant.

As a separate sequence, keep the approved Hinglish move in the tracker before running the explicit offer case. The new 15:45–16:45 IST slot blocks the 16:05 request for the same panelist. Expect a conflict, unchanged records and a request for another time. Do not invent a conflicting start time or reveal another candidate. In a fresh workspace the 16:05 booking should succeed.
