import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { reviewStep, withStore } from "../lib/store";
import { storedEvidence } from "../../core/packet.mjs";

export default defineDynamic(async ctx => {
  const step = await reviewStep(ctx);
  if (step.pasted || (step.stored && !step.loaded)) return null;
  return defineTool({
    description: "Read one stored candidate. For panel review copy evidenceLines exactly. Use the matching risk owner and clarificationQuestion. Skip lookups for pasted notes.",
    availableInSubagents: false,
    inputSchema: z.strictObject({
      candidateId: z.string().min(1).max(100).describe("Exact roster candidateId or recruiter-supplied ID. Never guess from a name."),
    }),
    execute({ candidateId }) {
      return withStore(store => {
        const brief = store.brief(candidateId);
        return step.loaded ? { ...brief, evidenceLines: storedEvidence(brief.interviews) } : brief;
      });
    },
  });
});
