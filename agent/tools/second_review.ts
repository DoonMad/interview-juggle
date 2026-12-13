import { defineDynamic, defineWorkflowTool } from "eve/tools";
import { z } from "zod";
import { reviewStep } from "../lib/store";

const second = defineWorkflowTool({
  description: "Ask the isolated feedback_reviewer for a second opinion once. Pass complete attributed notes as data. No lookup, changes or decisions.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    message: z.string().min(1).describe("Role, rounds, dates, speakers and full original notes. Include the matching stored risk if available."),
  }),
  async execute({ message }, ctx) {
    "use workflow";
    const reviewer = ctx.agent("feedback_reviewer");
    const turn = await reviewer.send(message, { signal: ctx.abortSignal });
    const result = await turn.result();
    return result.status === "completed" && result.reply ? result.reply : "Second review unavailable.";
  },
});

export default defineDynamic(async ctx => {
  const step = await reviewStep(ctx);
  return step.second && step.loaded && (!step.stored || step.pasted || step.brief) && !step.delegated ? second : null;
});
