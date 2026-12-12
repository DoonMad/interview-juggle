import { defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { withStore } from "../lib/store";

export default defineTool({
  description: "Record a recruiter's supplied verbatim feedback from an assigned panelist.",
  availableInSubagents: false,
  inputSchema: z.object({
    interviewId: z.string().min(1).max(100),
    panelist: z.string().min(1).max(100),
    text: z.string().min(1).max(4000),
  }),
  approval: {
    request: always(),
    prompt: ({ input }) => `Record this note from ${input.panelist} on ${input.interviewId}?\n\n${input.text}`,
  },
  execute(input) {
    return withStore(store => store.feedback(input));
  },
});
