import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { chatgpt } from "eve/models/openai";

const useLocal = process.env.RECRUITER_LOCAL_MODEL === "1";
const local = createOpenAICompatible({
  name: "local-llama",
  baseURL: "http://127.0.0.1:8097/v1",
  includeUsage: true,
});

export const modelSettings = {
  model: useLocal ? local("qwen3-4b") : chatgpt(),
  ...(useLocal && { modelContextWindowTokens: 32768 }),
};
