import { localReviewRequest } from "../../core/review-route.mjs";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { chatgpt } from "eve/models/openai";
import { defineDynamic } from "eve/models";
import type { LanguageModelV4 } from "@ai-sdk/provider";
import { reviewStep, suppliedId } from "./store";
import { renderPacket, privateReviewOnly, storedReviewReply } from "../../core/packet.mjs";

const useLocal = process.env.RECRUITER_LOCAL_MODEL === "1";
const local = createOpenAICompatible({
  name: "local-llama",
  baseURL: "http://127.0.0.1:" + Number(process.env.RECRUITER_MODEL_PORT ?? 8097) + "/v1",
  includeUsage: true,
  transformRequestBody: localReviewRequest,
});

// A finite read-only route for structured evidence. Only three reads are
// possible. Eve still owns tool availability, execution and the session log.
function reviewTurn(text: string, toolName?: "eve__skill" | "review_packet" | "candidate_brief", candidateId?: string) {
  const call = toolName && {
    type:"tool-call" as const, toolCallId:crypto.randomUUID(), toolName,
    input:JSON.stringify(toolName === "eve__skill" ? {name:"review-panel-feedback"} : {candidateId}),
  };
  const usage = {
    inputTokens: {total:0, noCache:0, cacheRead:0, cacheWrite:0},
    outputTokens: {total:0, text:0, reasoning:0},
  };
  const finishReason = call ? {unified:"tool-calls" as const,raw:"tool-calls"} : {unified:"stop" as const,raw:"stop"};
  const model: LanguageModelV4 = {
    specificationVersion:"v4", provider:"interview-juggle", modelId:"review-renderer",
    supportedUrls:{},
    async doGenerate() {
      return {content:[call || {type:"text",text}], finishReason, usage, warnings:[]};
    },
    async doStream() {
      return {stream:new ReadableStream({
        start(controller) {
          controller.enqueue({type:"stream-start",warnings:[]});
          if (call) controller.enqueue(call);
          else {
            controller.enqueue({type:"text-start",id:"review"});
            controller.enqueue({type:"text-delta",id:"review",delta:text});
            controller.enqueue({type:"text-end",id:"review"});
          }
          controller.enqueue({type:"finish",finishReason,usage});
          controller.close();
        },
      })};
    },
  };
  return {model, modelContextWindowTokens:65536};
}

const provider = useLocal ? local("qwen3-4b") : chatgpt();
// The isolated reviewer has no access to the root agent's review tools.
export const reviewerSettings = {
  model:provider, ...(useLocal && {modelContextWindowTokens:16384}),
};
export const modelSettings = {
  model: defineDynamic(async ctx => {
    const step = await reviewStep(ctx);
    if ((step.pasted || step.stored) && !ctx.session.auth.initiator?.attributes?.briefOnly) {
      if (privateReviewOnly(step.request)) return reviewTurn("Panel feedback is private. Ask for an internal review or a logistics-only candidate update.");
      if (step.failed) return reviewTurn("The private review failed. Please check the sources manually. No action taken.");
      const id = step.request.match(/\bcandidate id\s*[:=#]?\s*([a-z0-9-]+)\b/i)?.[1].toLowerCase();
      if (!step.pasted && (!id || !suppliedId(step.request,id) || /\b(?:or|ya|instead|except|not|nahi|skip|exclude|another)\b/i.test(step.request) ||
          /\bcandidate id\s*[:=#]?\s*[\w-]+\s*(?:\/|&|\band\b\s+(?!tell|show|compare|give|review|check|suggest|explain))|[\r\n]/i.test(step.request)))
        return reviewTurn("Please provide one unambiguous candidate ID for this private review.");
      if (!step.loaded) return reviewTurn("", "eve__skill");
      if (!step.pasted && !step.brief) return reviewTurn("", "candidate_brief", id);
      if (!step.second || step.delegated) {
        if (!step.pasted) return reviewTurn(storedReviewReply(step.candidate,id));
        if (!step.packet) return reviewTurn("", "review_packet");
        return reviewTurn(renderPacket(step.request));
      }
    }
    // Dynamic selections require an explicit budget for providers absent
    // from Eve's gateway catalog. Keep hosted context bounded as well.
    return {model:provider, modelContextWindowTokens:useLocal ? 16384 : 32768};
  }),
};
