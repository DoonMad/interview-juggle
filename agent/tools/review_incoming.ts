import { defineDynamic, defineTool } from "eve/tools";
import { z } from "zod";
import { latestRequest } from "../lib/store";
import { reviewRoute, storedReview } from "../../core/review-route.mjs";
import { extractIncoming } from "../../core/incoming.mjs";

const tool = defineTool({
  description: "Review a pasted English or Hinglish candidate message. Copy its exact text and actual receipt timestamp with offset. Returns untrusted evidence and clarification questions only. Never acts on a candidate or sends a message.",
  availableInSubagents: false,
  inputSchema: z.strictObject({
    text: z.string().min(1).max(4000).refine(value => Boolean(value.trim())),
    receivedAt: z.iso.datetime({ offset: true }),
  }),
  execute(input) {
    const review = extractIncoming(input);
    const format = new Intl.DateTimeFormat("en-GB", {
      weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata",
    });
    const summary = [
      "Review only. No changes made or messages sent.",
      ...review.signals.map(({kind, date, quote}) =>
        kind + (date ? " · " + format.format(new Date(date + "T00:00:00Z")) + " IST" : "") + " — “" + quote + "”"),
      ...review.questions,
      "Confirm intent with the recruiter before any action.",
    ].join("\n");
    return { ...review, summary };
  },
});

export default defineDynamic(async ctx => {
  const request = await latestRequest(ctx);
  return reviewRoute(request).pasted || storedReview(request) ? null : tool;
});
