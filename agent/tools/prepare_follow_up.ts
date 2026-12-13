import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { blockTrackerActions } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Only on request for a stored draft. Show the returned action ID, recipient, status and text. No delivery. Never use for pasted notes or to suggest wording.",
  availableInSubagents: false,
  inputSchema: z.strictObject({ interviewId: z.string().min(1).max(100).describe("Copy risk.interviewId, never candidateId."), kind: z.string().min(1).max(100).describe("Copy risk.kind from the same current risk.") }),
  execute(input) {
    return withStore(store => store.propose(input));
  },
});

export default defineDynamic(async ctx => blockTrackerActions(await latestRequest(ctx)) ? null : tool);
