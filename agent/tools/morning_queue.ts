import { defineTool } from "eve/tools";
import { z } from "zod";
import { withStore } from "../lib/store";

export default defineTool({
  description: "Read the fixture clock, weekly interview roster, evidence-backed risks and tracked actions.",
  inputSchema: z.object({}),
  execute() {
    return withStore(store => {
      const { now, timezone, interviews, risks, actions } = store.snapshot();
      type RosterRow = Record<"id" | "candidateId" | "candidate" | "role" | "round" | "startsAt", string>;
      const roster = interviews.map(({ id, candidateId, candidate, role, round, startsAt }: RosterRow) =>
        ({ id, candidateId, candidate, role, round, startsAt }));
      type ActionState = Record<"id" | "interviewId" | "kind" | "status", string>;
      const statuses = actions.map(({ id, interviewId, kind, status }: ActionState) =>
        ({ id, interviewId, kind, status }));
      return { now, timezone, roster, risks, actions: statuses };
    });
  },
});
