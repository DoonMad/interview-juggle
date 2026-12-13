import { defineEval } from "eve/evals";
import { equals } from "eve/evals/expect";
import { openStore } from "../../core/store.mjs";

export default defineEval({
  description: "Exercise the real local handlers, session permissions, and human approval using scripted tool calls.",
  async test(t) {
    const store = openStore({ filename: process.env.RECRUITER_DB });
    try {
      const initial = store.snapshot();
      const message = await t.send("Review the pasted candidate message");
      message.calledTool("review_incoming", { count: 1 });
      message.messageIncludes("Please reschedule to Friday. Actually, Monday instead");
      message.messageIncludes("2026-12-14");
      message.messageIncludes("Monday, 14 December 2026");
      message.messageIncludes("No changes made or messages sent.");
      message.notEvent("interaction.opened");
      t.check(store.snapshot(), equals(initial));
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
      const intake = "Add the systems round for ID trial-17. Competing offer due 12 December.";
      const count = () => store.snapshot().interviews.length;
      const before = count();
      const beforeGuesses = store.snapshot();
      for (const prompt of [
        "Add the systems round for Asha Patil",
        "Add the systems round for ID trial-170",
        "Book Nila for a follow-up interview",
        "Schedule backend sde-2 for Asha with Ravi",
        "Book Asha, ID missing",
        "Book Asha, ID will follow",
        "Book Asha, ID to be confirmed",
      ]) {
        const invented = await t.send(prompt);
        // Schema validation happens before Eve emits an approval or records a call.
        invented.notCalledTool("create_interview");
        invented.notEvent("interaction.opened");
        t.check(store.snapshot(), equals(beforeGuesses)).label(prompt);
      }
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
      const noOffer = await t.send("Book a screen for ID screen-a. No offer deadline.");
      noOffer.awaitingInput();
      await noOffer.session.respondAll("approve");
      const screen = store.brief("screen-a");
      t.check(screen.interviews[0].startsAt, equals("2026-12-10T18:45:00.000Z"));
      t.check("offerDue" in screen.interviews[0], equals(false));
      t.check(screen.risks.length, equals(0));
      const known = await t.send("Book Uma Shah's final round");
      known.awaitingInput();
      await known.session.respondAll("deny");
      t.check(store.brief("screen-a").interviews.length, equals(1));

      store.createInterview({ candidateId: "screen-b", candidate: "UMA SHAH", role: "Analyst",
        round: "Screen", panelist: "Lila Bose", startsAt: "2026-12-11T05:00:00Z" });
      const ambiguous = await t.send("Book Uma Shah's final round");
      ambiguous.notCalledTool("create_interview");
      ambiguous.notEvent("interaction.opened");
      const first = screen.interviews[0];
      const target = first.id + " " + first.startsAt + " 0";
      for (const prompt of ["Move " + target, "Cancel " + target + " screen-b"]) {
        const guessed = await t.send(prompt);
        guessed.notCalledTool("change_interview");
        guessed.notEvent("interaction.opened");
      }
      const selected = await t.send("Cancel " + target + " screen-a");
      selected.awaitingInput();
      await selected.session.respondAll("deny");
      t.check(store.brief("screen-a").interviews[0].status, equals("scheduled"));
      t.check(store.brief("screen-b").interviews[0].status, equals("scheduled"));

      const namesake = { candidate: "Kavya Sen", role: "Data Analyst", round: "Case study" };
      store.createInterview({ ...namesake, candidateId: "ks-41", panelist: "Yash Naik",
        startsAt: "2026-12-10T10:15:00+05:30" });
      store.createInterview({ ...namesake, candidateId: "ks-84", panelist: "Lila Bose",
        startsAt: "2026-12-10T11:30:00+05:30" });
      store.createInterview({ ...namesake, candidate: "Arun Ray", candidateId: "ar-12",
        panelist: "Lila Bose", startsAt: "2026-12-10T15:30:00+05:30" });
      const beforeCancel = store.snapshot();
      const unrelated = await t.send("Cancel only ks-84's case study. That one only.");
      unrelated.notCalledTool("change_interview");
      unrelated.notEvent("interaction.opened");
      t.check(store.snapshot(), equals(beforeCancel));
      const excluded = await t.send("Cancel only ks-84's case study. Do not change ks-41.");
      excluded.notCalledTool("change_interview");
      excluded.notEvent("interaction.opened");
      t.check(store.snapshot(), equals(beforeCancel));
      const allowed = await t.send("Cancel only ks-84's case study.");
      allowed.awaitingInput();
      await allowed.session.respondAll("deny");
      t.check(store.snapshot(), equals(beforeCancel));
      const denied = await t.send("Record verified link problem");
      denied.awaitingInput();
      await denied.session.respondAll("deny");
      t.check(store.snapshot(), equals(beforeCancel));
      const recorded = await t.send("Record verified link problem");
      recorded.awaitingInput();
      await recorded.session.respondAll("approve");
      t.check(store.snapshot().risks.some((r:{kind:string}) => r.kind === "candidate-message"),equals(true));
      // A new message invalidates this candidate's pending approvals only.
      const expectedActions = beforeCancel.actions.map((action:{candidateId:string,status:string}) =>
        action.candidateId === "rohit" && action.status === "pending"
          ? {...action,status:"stale",decidedAt:beforeCancel.now} : action);
      t.check(store.snapshot().actions,equals(expectedActions));
    } finally {
      store.close();
    }
  },
});
