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
