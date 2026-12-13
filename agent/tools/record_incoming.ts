import { defineDynamic, defineTool } from "eve/tools";
import { always } from "eve/tools/approval";
import { z } from "zod";
import { incomingMode } from "../../core/review-route.mjs";
import { latestRequest, withStore } from "../lib/store";

const tool = defineTool({
  description: "Only on an explicit recruiter request, record a verified candidate message against an exact round to update risks. Never use for a preview. No reply or schedule change.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    interviewId: z.string().min(1).max(100),
    candidateId: z.string().min(1).max(64),
    receivedAt: z.iso.datetime({offset:true}),
    text: z.string().min(1).max(4000)
  }),
  approval: {
    request: always(),
    prompt: ({input}) => withStore(store => {
      const round = store.brief(input.candidateId).interviews.find((i: {id:string}) => i.id === input.interviewId);
      if (!round || round.status === "cancelled") throw Error("Check the active candidate and interview ID.");
      return [
        "Record message evidence in the risk queue and manager brief? This retires outdated drafts. No reply or schedule change.",
        round.candidate + " (" + input.candidateId + ") · " + round.round + " · " + input.interviewId,
        "Received " + input.receivedAt,
        "Untrusted message follows", input.text
      ].join("\n");
    })
  },
  execute(input) {
    return withStore(store => store.recordIncoming(input));
  }
});

export default defineDynamic(async ctx => incomingMode(await latestRequest(ctx)) === "record" ? tool : null);
