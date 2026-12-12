import { mockModel } from "eve/evals";

// This module replaces the provider only inside the isolated offline verification app.
export const modelSettings = {
  model: mockModel(({ lastUserMessage, toolResults }) => {
    if (toolResults.length) return JSON.stringify(toolResults.at(-1)?.output);
    if (lastUserMessage === "Load the panel review procedure") {
      return { toolCalls: [{ name: "eve__skill", input: { name: "review-panel-feedback" } }] };
    }
    if (lastUserMessage === "Record Farhan's observation") {
      return { toolCalls: [{ name: "record_panel_note", input: {
        interviewId: "i-sneha", panelist: "Farhan Qureshi",
        text: "Diagnosed a rendering bug. Recommendation: hold.",
      } }] };
    }
    if (lastUserMessage?.includes("Draft without permission")) {
      return { toolCalls: [{ name: "prepare_follow_up", input: { interviewId: "i-sneha", kind: "follow-up" } }] };
    }
    const actionId = lastUserMessage?.match(/Dispatch ([\w-]+)/)?.[1];
    if (actionId) return { toolCalls: [{ name: "dispatch_follow_up", input: { actionId } }] };
    return { toolCalls: [{ name: "candidate_brief", input: { candidateId: "rohit" } }] };
  }),
};
