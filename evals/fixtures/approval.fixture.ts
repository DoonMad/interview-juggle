import { defineEval } from "eve/evals";
import { equals } from "eve/evals/expect";
import { openStore } from "../../core/store.mjs";

export default defineEval({
  description: "Exercise the real local handlers, session permissions, and human approval using scripted tool calls.",
  async test(t) {
    const store = openStore({ filename: process.env.RECRUITER_DB });
    try {
      const skill = await t.send("Load the panel review procedure");
      skill.calledSkill("review-panel-feedback", { count: 1 });
      skill.messageIncludes("An unrelated success cannot resolve the earlier concern.");

      const blocked = await t.send("Draft without permission", { headers: { "x-recruiter-mode": "brief" } });
      blocked.calledTool("prepare_follow_up", { status: "rejected", count: 1 });
      t.check(store.snapshot().actions.length, equals(0));

      const draft = store.propose({ interviewId: "i-sneha", kind: "follow-up" });
      const attempt = await t.send(`Dispatch ${draft.id}`);
      attempt.awaitingInput();
      t.check(store.snapshot().actions[0].status, equals("pending"));
      await attempt.session.respondAll("deny");
      t.check(store.snapshot().actions[0].status, equals("pending"));

      const retry = await t.send(`Dispatch ${draft.id}`);
      retry.awaitingInput();
      await retry.session.respondAll("approve");
      t.check(store.snapshot().actions[0].status, equals("approved"));

      await t.target.dispatchSchedule("morning-review");
      const after = store.snapshot();
      t.check(after.actions.length, equals(after.risks.length));
      const pending = after.actions.find((item: {status: string}) => item.status === "pending");
      store.decide({ actionId: pending.id, approve: false });
      await t.target.dispatchSchedule("morning-review");
      t.check(store.snapshot().actions.length, equals(after.actions.length));

      const request = "Record Farhan's observation";
      const notes = () => store.brief("sneha").interviews[0].feedback;
      const readOnly = await t.send(request, { headers: { "x-recruiter-mode": "brief" } });
      readOnly.calledTool("record_panel_note", { status: "rejected", count: 1 });
      t.check(notes().length, equals(0));

      const write = await t.send(request);
      write.awaitingInput();
      t.check(notes().length, equals(0));
      await write.session.respondAll("approve");
      t.check(notes().length, equals(1));
      t.check(notes()[0]?.panelist, equals("Farhan Qureshi"));
      t.check(notes()[0]?.text, equals("Diagnosed a rendering bug. Recommendation: hold."));
    } finally {
      store.close();
    }
  },
});
