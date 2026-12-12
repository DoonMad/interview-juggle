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
