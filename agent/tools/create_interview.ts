import { blockTrackerActions } from "../../core/review-route.mjs";
import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { bookingReceipt, displayStart, latestRequest, selectedCandidate, suppliedId, withStore } from "../lib/store";

const label = z.string().min(1).max(100).refine(value =>
  !/[\p{Cc}\u202a-\u202e\u2066-\u2069]/u.test(value) && /[\p{L}\p{N}]/u.test(value),
  "Use a single line with a letter or number.");

export default defineDynamic(async ctx => {
  const request = await latestRequest(ctx);
  return blockTrackerActions(request) ? null : bookingTool(request);
});

function bookingTool(request: string) {
  return defineTool({
    description: "Record a local 60-minute interview. For a new candidate first ask the recruiter for the exact ID if missing. Never generate it from a name. No invitations are sent.",
    availableInSubagents: false,
    inputSchema: z.strictObject({
      candidateId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)
        .describe("Recruiter-supplied reference or confirmed existing ID. Never invent or slugify."),
      candidate: label.describe("Full candidate name. Preserve stored spelling."),
      role: label.describe("Exact role supplied or confirmed for this candidate."),
      round: label.describe("Recruiter-supplied interview round."),
      panelist: label.describe("One assigned panelist. Ask if missing or ambiguous."),
      startsAt: z.iso.datetime({ offset: true }).describe("ISO date and time with an explicit offset, e.g. 2026-12-10T15:00:00+05:30"),
      offerDue: z.union([z.iso.date(), z.literal("")]).optional()
        .describe("Leave empty unless the recruiter explicitly gives a competing job offer deadline. Never infer it from the interview date."),
    }).refine(input => {
      const match = withStore(store => store.bookingIdentity({ candidateId: input.candidateId }));
      if (!match) return suppliedId(request, input.candidateId, input.candidate);
      return match.candidate === input.candidate && match.role === input.role && selectedCandidate(request, match);
    }, "Missing or ambiguous candidate reference. Ask for the exact candidate ID. Do not invent or retry it."),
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
}
