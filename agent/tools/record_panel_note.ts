import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { blockTrackerActions } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Only on explicit save. Verify assignment in candidate_brief, seek approval and save the exact supplied note. Never save a review or private recruiter note.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    interviewId: z.string().min(1).max(100).describe("Exact interviews[].id for the intended started round."),
    panelist: z.string().min(1).max(100).describe("Exact assigned author in that round. Ask if unclear."),
    text: z.string().min(1).max(4000).describe("Verbatim supplied feedback including negatives and conditions."),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) => `Record this note from ${input.panelist} on ${input.interviewId}?\n\n${input.text}`,
  },
  execute(input) {
    return withStore(store => store.feedback(input));
  },
});

export default defineDynamic(async ctx => blockTrackerActions(await latestRequest(ctx)) ? null : tool);
