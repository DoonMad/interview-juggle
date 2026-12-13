import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { reviewStep } from "../lib/store";
import { renderPacket } from "../../core/packet.mjs";

export default defineDynamic(async ctx => {
  const { request, pasted, loaded, packet, second, delegated } = await reviewStep(ctx);
  if (!pasted || !loaded || packet || (second && !delegated)) return null;
  return defineTool({
    description: "After loading review-panel-feedback, copy the exact pasted evidence and check the suggested review. No lookup or saving. Call once with {}.",
    availableInSubagents: false,
    inputSchema: z.strictObject({}),
    execute() {
      return renderPacket(request);
    },
  });
});
