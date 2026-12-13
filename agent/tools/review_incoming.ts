import { defineTool } from "eve/tools";
import { z } from "zod";
import { extractIncoming } from "../../core/incoming.mjs";

export default defineTool({
  description: "Review a pasted English or Hinglish candidate message. Copy its exact text and actual receipt timestamp with offset. Returns untrusted evidence and clarification questions only. Never acts on a candidate or sends a message.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    text: z.string().min(1).max(4000).refine(value => Boolean(value.trim())),
    receivedAt: z.iso.datetime({ offset: true }),
  }),
  execute(input) {
    return extractIncoming(input);
  },
});
