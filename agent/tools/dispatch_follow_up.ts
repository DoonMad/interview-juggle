import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { blockTrackerActions } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Only for explicit delivery of a reviewed pending draft. Seek approval once and record a local simulation. No external send. Stop on denial.",
  availableInSubagents: false,
  inputSchema: z.strictObject({ actionId: z.string().min(1).max(100).describe("Exact pending action ID from the reviewed draft. Never use an interview ID.") }),
  approval: {
    request: always(),
    prompt: ({ input }) => withStore(store => {
      const draft = store.snapshot().actions.find((action: {id: string}) => action.id === input.actionId);
      if (!draft || draft.status !== "pending") throw new Error("This draft is no longer pending.");
      return `Record simulated delivery to ${draft.recipient}?\n\n${draft.draft}`;
    }),
  },
  execute({ actionId }) {
    return withStore(store => store.decide({ actionId, approve: true }));
  },
});

export default defineDynamic(async ctx => blockTrackerActions(await latestRequest(ctx)) ? null : tool);
