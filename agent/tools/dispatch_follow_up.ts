import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { withStore } from "../lib/store";

export default defineTool({
  description: "Ask the recruiter to approve a stored draft and record one local simulated delivery.",
  availableInSubagents: false,
  inputSchema: z.object({ actionId: z.string().min(1).max(100) }),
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
