import { defineTool } from "eve/tools";
import { z } from "zod";
import { withStore } from "../lib/store";

export default defineTool({
  description: "Prepare a reviewable draft for one current risk. Use the interview ID and kind returned by morning_queue or candidate_brief.",
  availableInSubagents: false,
  inputSchema: z.object({ interviewId: z.string().min(1).max(100), kind: z.string().min(1).max(100) }),
  execute(input) {
    return withStore(store => store.propose(input));
  },
});
