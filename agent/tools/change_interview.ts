import { blockTrackerActions } from "../../core/review-route.mjs";
import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { bookingReceipt, displayStart, latestRequest, selectedCandidate, withStore } from "../lib/store";

export default defineDynamic(async ctx => {
  const request = await latestRequest(ctx);
  return blockTrackerActions(request) ? null : changeTool(request);
});

function changeTool(request: string) {
  return defineTool({
    description: "Reschedule or cancel one future manual round. First call candidate_brief with the candidate ID to find the exact interview ID, old time and schedule revision, unless already returned by a successful booking. No calendar updates or messages are sent.",
    availableInSubagents: false,
    inputSchema: z.strictObject({
      interviewId: z.string().min(1).max(100).describe("Copy interviews[].id from candidate_brief. Never invent an ID or use candidateId."),
      expectedStart: z.iso.datetime({ offset: true }).describe("OLD time before the change. Copy the existing round's startsAt unchanged."),
      expectedRevision: z.number().int().nonnegative().describe("Copy the existing round's scheduleRevision, including zero. Never guess or increment it."),
      startsAt: z.iso.datetime({ offset: true }).optional().describe("REQUIRED for a move: NEW local time. Keep IST clock digits unchanged and append +05:30. Omit for cancellation."),
      status: z.literal("cancelled").optional().describe("REQUIRED for cancellation only. Omit for a move."),
    }).refine(input => Boolean(input.startsAt) !== Boolean(input.status),
      "Move requires interviewId, expectedStart (OLD time), expectedRevision and startsAt (NEW time). Cancel requires interviewId, expectedStart (OLD time), expectedRevision and status='cancelled'.")
      .refine(input => {
        const match = withStore(store => store.bookingIdentity({ interviewId: input.interviewId }));
        return !!match && selectedCandidate(request, match);
      }, "Check the booking and ask for one exact candidate ID. Never select an excluded candidate."),
    approval: {
      request: always(),
      prompt: ({ input }) => withStore(store => {
        const { now, interviews } = store.snapshot();
        const item = interviews.find((row: { id: string }) => row.id === input.interviewId);
        if (!item || item.startsAt !== new Date(input.expectedStart).toISOString() ||
            input.expectedRevision !== item.scheduleRevision) {
          throw new Error("No matching current booking. Call candidate_brief to check the interview ID, startsAt and scheduleRevision. Confirm the current booking with the recruiter.");
        }
        if (item.source !== "manual" || item.calendar || item.status !== "scheduled" || item.startsAt <= now) {
          throw new Error("Only a future, manually entered interview can be changed here.");
        }
        return [
          input.startsAt ? "Reschedule this local interview?" : "Cancel this local interview?",
          `Candidate: ${item.candidate} (${item.candidateId})`,
          `Role: ${item.role} · Round: ${item.round}`,
          `Panelist: ${item.panelists.join(", ")}`,
          `Current start: ${displayStart(item.startsAt)}`,
          ...(input.startsAt ? [`New start: ${displayStart(input.startsAt)} · 60 minutes`] : []),
          "No calendar update or message will be sent.",
        ].join("\n");
      }),
    },
    execute(input) {
      return withStore(store => bookingReceipt(store.changeInterview(input), input.status ? "Cancelled" : "Rescheduled"));
    },
  });
}
