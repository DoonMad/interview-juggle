import { defineEval } from "eve/evals";

export default defineEval({
  description: "Find Rohit's attributed feedback from both rounds before summarizing the discrepancy.",
  async test(t) {
    const turn = await t.send("Get Rohit's candidate brief for Priyanka. Quote both panelists and identify the missing evidence.");
    t.succeeded();
    t.calledTool("candidate_brief", { input: { candidateId: "rohit" } });
    turn.messageIncludes(/concurrency/i);
    turn.messageIncludes(/go ahead/i);
    t.notCalledTool("dispatch_follow_up");
  },
});
