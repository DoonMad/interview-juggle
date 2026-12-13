import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { reviewRoute } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Read one stored candidate. For a panel review load review-panel-feedback first. Match interviews[].feedback to its round. Use the risk owner and exact clarificationQuestion. Skip lookups for pasted notes.",
  availableInSubagents: false,
  inputSchema: z.strictObject({ candidateId: z.string().min(1).max(100).describe("Exact roster candidateId or recruiter-supplied ID. Never guess from a name.") }),
  execute({ candidateId }) {
    return withStore(store => store.brief(candidateId));
  },
});

export default defineDynamic(async ctx => reviewRoute(await latestRequest(ctx)).pasted ? null : tool);
