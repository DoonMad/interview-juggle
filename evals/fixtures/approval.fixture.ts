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

      const briefOnly = { headers: { "x-recruiter-mode": "brief" } };
      const intake = "Add the systems round";
      const count = () => store.snapshot().interviews.length;
      const before = count();
      const blockedCreate = await t.send(intake, briefOnly);
      blockedCreate.calledTool("create_interview", { status: "rejected", count: 1 });
      t.check(count(), equals(before));
      const deniedCreate = await t.send(intake);
      deniedCreate.awaitingInput();
      await deniedCreate.session.respondAll("deny");
      t.check(count(), equals(before));
      const create = await t.send(intake);
      create.awaitingInput();
      t.check(count(), equals(before));
      await create.session.respondAll("approve");
      t.check(count(), equals(before + 1));

      const round = () => store.brief("trial-17").interviews[0];
      const original = round();
      t.check(original.panelists[0], equals("Ravi Joshi"));
      t.check(original.startsAt, equals("2026-12-10T05:30:00.000Z"));
      t.check(original.scheduleRevision, equals(0));
      const move = `Move ${original.id} ${original.startsAt} ${original.scheduleRevision}`;
      const blockedMove = await t.send(move, briefOnly);
      blockedMove.calledTool("change_interview", { status: "rejected", count: 1 });
      t.check(round().startsAt, equals(original.startsAt));
      const approvedMove = await t.send(move);
      approvedMove.awaitingInput();
      t.check(round().startsAt, equals(original.startsAt));
      await approvedMove.session.respondAll("approve");
      t.check(round().startsAt, equals("2026-12-11T08:30:00.000Z"));
      t.check(round().scheduleRevision, equals(1));
      const roster = await t.send("Read the current roster");
      roster.calledTool("morning_queue", { count: 1 });
      roster.messageIncludes(/"scheduleRevision":1/);

      const brief = await t.send("Check the systems round deadline", briefOnly);
      brief.calledTool("candidate_brief", { input: { candidateId: "trial-17" } });
      brief.messageIncludes(/"kind":"offer-deadline"/);
      brief.messageIncludes(/"owner":"HR team"/);
      brief.messageIncludes(/"scheduleRevision":1/);

      const cancel = () => `Cancel ${original.id} ${round().startsAt} ${round().scheduleRevision}`;
      const deniedCancel = await t.send(cancel());
      deniedCancel.awaitingInput();
      await deniedCancel.session.respondAll("deny");
      t.check(round().status, equals("scheduled"));
      // Another editor moves away and back while the approver is reading the old request.
      const staleCancel = await t.send(cancel());
      staleCancel.awaitingInput();
      const moved = round();
      for (const startsAt of [original.startsAt, moved.startsAt]) {
        const current = round();
        store.changeInterview({interviewId: current.id, expectedStart: current.startsAt, expectedRevision: current.scheduleRevision, startsAt});
      }
      await staleCancel.session.respondAll("approve");
      t.check(round().status, equals("scheduled"));
      t.check(round().startsAt, equals(moved.startsAt));
      t.check(round().scheduleRevision, equals(3));
      const approvedCancel = await t.send(cancel());
      approvedCancel.awaitingInput();
      await approvedCancel.session.respondAll("approve");
      t.check(round().status, equals("cancelled"));
      t.check(store.brief("trial-17").risks.length, equals(0));
      t.check(count(), equals(before + 1));
    } finally {
      store.close();
    }
  },
});
