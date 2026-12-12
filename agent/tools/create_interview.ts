import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { bookingReceipt, displayStart, withStore } from "../lib/store";

const label = z.string().min(1).max(100).refine(value =>
  !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value) && /[\p{L}\p{N}]/u.test(value),
  "Use a single line with a letter or number.");

export default defineTool({
  description: "Record one 60-minute interview in the local tracker for a new or existing candidate. Use the recruiter's exact candidate reference and one panelist. No invitations are sent.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    candidateId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
    candidate: label,
    role: label,
    round: label,
    panelist: label,
    startsAt: z.iso.datetime({ offset: true }).describe("ISO date and time with an explicit offset, e.g. 2026-12-10T15:00:00+05:30"),
    offerDue: z.union([z.iso.date(), z.literal("")]).optional()
      .describe("Leave empty unless the recruiter explicitly gives a competing job offer deadline. Never infer it from the interview date."),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) => [
      "Record this local interview? No invitation will be sent.",
      `Candidate: ${input.candidate} (${input.candidateId})`,
      `Role: ${input.role}`,
      `Round: ${input.round}`,
      `Panelist: ${input.panelist}`,
      `Start: ${displayStart(input.startsAt)} · 60 minutes`,
      ...(input.offerDue ? [`Competing offer due: ${input.offerDue} (IST) · Flag this round for HR review`] : []),
    ].join("\n"),
  },
  execute(input) {
    const booking = { ...input, offerDue: input.offerDue || undefined };
    return withStore(store => bookingReceipt(store.createInterview(booking), "Recorded"));
  },
});
