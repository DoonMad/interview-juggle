import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { blockTrackerActions } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Read the tracker mode, clock, roster with candidate and interview IDs, panelists, current risks and action status.",
  availableInSubagents: false,
  inputSchema: z.strictObject({}),
  execute() {
    return withStore(store => {
      const { mode, now, timezone, interviews, risks, actions } = store.snapshot();
      type RosterRow = Record<"id" | "candidateId" | "candidate" | "role" | "round" | "startsAt" | "status", string> &
        { panelists: string[], source?: string, calendar?: unknown, scheduleRevision?: number };
      const roster = interviews.map(({ id, candidateId, candidate, role, round, startsAt, status, panelists, source, calendar, scheduleRevision }: RosterRow) =>
        ({ id, candidateId, candidate, role, round, startsAt, status, panelists, scheduleRevision, source: calendar ? "calendar" : source ?? "fixture" }));
      type ActionState = Record<"id" | "interviewId" | "kind" | "status", string>;
      const statuses = actions.map(({ id, interviewId, kind, status }: ActionState) =>
        ({ id, interviewId, kind, status }));
      return { mode, now, timezone, roster, risks, actions: statuses };
    });
  },
});

export default defineDynamic(async ctx => blockTrackerActions(await latestRequest(ctx)) ? null : tool);
