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
export async function latestRequest(ctx: DynamicContext) {
  const messages = await ctx.messages();
  const requests = messages.flatMap(message => {
    if (message.role !== "user") return [];
    if (typeof message.content === "string") return [message.content];
    return message.content.flatMap(part => part.type === "text" ? [part.text] : []);
  });
  return requests.at(-1) ?? "";
}

export function suppliedId(text: string, id: string) {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(id)) return false;
  const token = new RegExp("(?<![\\p{L}\\p{N}_-])" + id + "(?![\\p{L}\\p{N}_-])", "u");
  const labelled = new RegExp("\\b(?:id|ref(?:erence)?)\\b\\s*(?:is\\s+|[:=#-]\\s*)?" + id + "(?![\\p{L}\\p{N}_-])", "iu");
  return text.trim() === id || labelled.test(text) ||
    (/[a-z]/.test(id) && /\d|[a-z]-[a-z]/.test(id) && token.test(text));
}
