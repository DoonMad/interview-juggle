import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { displayStart, withStore } from "../lib/store";

export default defineTool({
  description: "Reschedule or cancel one future manual interview in the local tracker. Copy its ID and original start from morning_queue. Supply exactly one of startsAt for a move or status for cancellation. No calendar updates or messages are sent.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    interviewId: z.string().min(1).max(100),
    expectedStart: z.iso.datetime({ offset: true }).describe("Exact start currently recorded in the roster"),
    startsAt: z.iso.datetime({ offset: true }).optional(),
    status: z.literal("cancelled").optional(),
  }).refine(input => Boolean(input.startsAt) !== Boolean(input.status), "Choose either a new start or cancellation."),
  approval: {
    request: always(),
    prompt: ({ input }) => withStore(store => {
      const { now, interviews } = store.snapshot();
      const item = interviews.find((row: { id: string }) => row.id === input.interviewId);
      if (!item || item.startsAt !== new Date(input.expectedStart).toISOString()) {
        throw new Error("Refresh the roster and review the current interview time before changing it.");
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
    return withStore(store => store.changeInterview(input));
  },
});
