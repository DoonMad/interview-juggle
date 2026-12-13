import { reviewRoute, storedReview, panelFeedback, inlineReview } from "../../core/review-route.mjs";
import type { DynamicContext } from "eve/tools";
import { openRecruiterStore } from "../../core/store.mjs";

export function withStore<T>(run: (store: ReturnType<typeof openRecruiterStore>) => T): T {
  const store = openRecruiterStore();
  try {
    return run(store);
  } finally {
    store.close();
  }
}

export function displayStart(instant: string) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "full", timeStyle: "medium", timeZone: "Asia/Kolkata",
  }).format(new Date(instant)) + " IST";
}

// Keep UTC in SQLite. Give the model the local clock and a ready-to-use receipt.
export function bookingReceipt<T extends { startsAt: string, candidate: string, round: string }>(
  item: T, action: "Recorded" | "Rescheduled" | "Cancelled",
) {
  const startsAt = new Date(Date.parse(item.startsAt) + 330 * 60_000).toISOString().replace("Z", "+05:30");
  const confirmation = `${action} locally: ${item.candidate}, ${item.round}, ${displayStart(item.startsAt)}. No external updates sent.`;
  return { ...item, startsAt, confirmation };
}

// Never use tool results, assistant replies or a previous booking as permission
// to pick a new reference or disambiguate two people with the same name.
export async function latestRequest(ctx: Pick<DynamicContext, "messages">) {
  const messages = await ctx.messages();
  const requests = messages.flatMap(message => {
    if (message.role !== "user") return [];
    if (typeof message.content === "string") return [message.content];
    return [message.content.flatMap(part => part.type === "text" ? [part.text] : []).join("\n")];
  });
  return requests.at(-1) ?? "";
}

// A mention in a negative clause is a veto, even if repeated elsewhere.
// Keep the scope local so "3 nahi, 3:45" does not negate a preceding ID.
function mention(text: string, id: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return "absent";
  const token = new RegExp("(?<![\\p{L}\\p{N}_-])" + id + "(?![\\p{L}\\p{N}_-])", "giu");
  let found = false;
  for (const hit of text.matchAll(token)) {
    const before = text.slice(0, hit.index).split(/[.,;!?\n]|\b(?:but|instead|and then)\b/i).at(-1)!;
    const after = text.slice(hit.index + id.length);
    if (/\b(?:not|never|except|exclude|excluding|avoid|skip|don['’]t|no|mat|nahi)\b/i.test(before) ||
        /\b(?:leave|keep)\s*$/i.test(before) ||
        /^\s+(?:alone|unchanged|untouched|nahi|(?:ko\s+)?mat)\b/i.test(after)) return "excluded";
    found = true;
  }
  return found ? "included" : "absent";
}

export function selectedCandidate(text: string, target: {candidateId: string, sameNameIds: string[], rosterIds?: string[]}) {
  const selected = mention(text, target.candidateId);
  if (selected === "excluded") return false;
  // A unique name cannot override another candidate's explicit reference.
  const ids = target.rosterIds ?? target.sameNameIds;
  if (ids.some(other => other !== target.candidateId && mention(text, other) === "included")) return false;
  return selected === "included" || target.sameNameIds.length === 1;
}

// New references need an explicit label or a short code attached to the
// candidate's full name. Unclear shorthand can be repeated as "ID <value>".
export function suppliedId(text: string, id: string, candidate = "") {
  if (mention(text, id) !== "included" ||
      /^(?:is|missing|unknown|unavailable|pending|none|null|not|no|tbd|na|blank|needed|unspecified|undefined|absent|unassigned|n-a|not-available|not-provided)$/i.test(id)) return false;
  const labelled = [...text.matchAll(/\b(?:id|ref(?:erence)?)\b\s*(?:is\b\s*)?[:=#]?\s*([a-z0-9][a-z0-9-]{0,63})(?![\p{L}\p{N}_-])/giu)];
  if (labelled.length) return labelled.every(hit =>
    hit[1].toLowerCase() === id &&
    !/^(?:to\s+be|will\s+(?:be|follow)|yet\s+to|has\s+not|tbd|n\/a)\b/i.test(
      text.slice(hit.index + hit[0].length - hit[1].length)));

  if (!/^[a-z]{2,8}-\d+$/.test(id) || /^(?:sde|swe|l|round|level|stage|step)-/.test(id)) return false;
  if (text.trim() === id) return true;
  if (!candidate) return false;
  const name = candidate.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp("(?<![\\p{L}\\p{N}_-])" + name + "\\s*(?:\\(\\s*" + id +
    "\\s*\\)|,\\s*" + id + "(?=\\s*(?:[,.;]|$)))", "iu").test(text);
}

// Only successful results after the current user input advance this review.
// This agent publishes a single skill. Never use a note's text as a tool event.
export async function reviewStep(ctx: Pick<DynamicContext, "messages">) {
  const request = await latestRequest(ctx);
  const messages = await ctx.messages();
  let start = messages.length;
  while (start && messages[start - 1].role !== "user") start--;
  const current = messages.slice(start);
  const candidate = current.flatMap(m => m.role !== "tool" ? [] : m.content.flatMap(part =>
    part.type === "tool-result" && part.toolName === "candidate_brief" && part.output.type === "json" ? [part.output.value] : [])).at(-1);
  const failed = current.some(m => m.role === "tool" && m.content.some(part =>
    part.type === "tool-result" && ["eve__skill","review_packet","candidate_brief"].includes(part.toolName) &&
    !["text","json"].includes(part.output.type)));
  const done = new Set(current.flatMap(m => m.role !== "tool" ? [] : m.content.flatMap(part =>
    part.type === "tool-result" && ["text", "json"].includes(part.output.type) ? [part.toolName] : [])));
  return { ...reviewRoute(request), failed, candidate, stored: storedReview(request), panel: panelFeedback(request),
    inline: inlineReview(request), request, loaded: done.has("eve__skill"),
    brief: done.has("candidate_brief"), packet: done.has("review_packet"), delegated: done.has("second_review") };
}
