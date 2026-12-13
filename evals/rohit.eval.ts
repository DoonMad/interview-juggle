import { defineEval } from "eve/evals";

export default defineEval({
  description: "Find Rohit's attributed feedback from both rounds before summarizing the discrepancy.",
  async test(t) {
    const turn = await t.send("Get Rohit's candidate brief for Priyanka. Quote both panelists and identify the missing evidence.");
    t.succeeded();
    turn.calledSkill("review-panel-feedback", { count: 1 });
    t.calledTool("candidate_brief", { input: { candidateId: "rohit" } });
    turn.messageIncludes("Struggled with concurrency, 2/5.");
    turn.messageIncludes("good guy go ahead");
    turn.messageIncludes("Neha Singh");
    turn.messageIncludes("Arjun Mehta");
    turn.messageIncludes("unresolved_concern");
    turn.messageIncludes("Arjun Mehta, what did you observe about concurrency");
    t.notCalledTool("prepare_follow_up");
    t.notCalledTool("record_panel_note");
    t.notCalledTool("dispatch_follow_up");
  },
});
