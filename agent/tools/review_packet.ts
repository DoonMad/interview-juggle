import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { reviewStep } from "../lib/store";
import { packetReview } from "../../core/packet.mjs";

export default defineDynamic(async ctx => {
  const { request, pasted, loaded, packet } = await reviewStep(ctx);
  if (!pasted || !loaded || packet) return null;
  return defineTool({
    description: "After loading review-panel-feedback, copy the exact pasted evidence and check the suggested review. No lookup or saving. Call once with {}.",
    availableInSubagents: false,
    inputSchema: z.strictObject({}),
    execute() {
      return packetReview(request) ?? "No automatic match. Follow the skill on the original notes. Clarify any missing attribution or order.";
    },
  });
});
