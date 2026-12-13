import { incomingMode } from "../../core/review-route.mjs";
import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { reviewStep, suppliedId, withStore } from "../lib/store";
import { storedEvidence } from "../../core/packet.mjs";

export default defineDynamic(async ctx => {
  const step = await reviewStep(ctx);
  if (incomingMode(step.request) === "preview" || step.pasted || step.inline || (step.stored && !step.loaded)) return null;
  const requested = step.request.match(/\bcandidate id\s*[:=#]?\s*([a-z0-9-]+)\b/i)?.[1].toLowerCase();
  const bound = step.stored && requested && suppliedId(step.request, requested) &&
    !/\b(?:or|ya|instead|except|not|nahi|skip|exclude)\b/i.test(step.request);
  const candidateIdSchema = bound ? z.literal(requested) : z.string().min(1).max(100);
  return defineTool({
    description: "Read one stored candidate. For panel review copy evidenceLines exactly. Use the matching risk owner and clarificationQuestion. Skip lookups for pasted notes.",
    availableInSubagents: false,
    inputSchema: z.strictObject({
      candidateId: candidateIdSchema.describe("Exact roster candidateId or recruiter-supplied ID. Never guess from a name."),
    }),
    execute({ candidateId }) {
      return withStore(store => {
        const brief = store.brief(candidateId);
        return step.loaded ? { ...brief, evidenceLines: storedEvidence(brief.interviews) } : brief;
      });
    },
  });
});
