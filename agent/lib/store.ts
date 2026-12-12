import { resolve } from "node:path";
import { openStore } from "../../core/store.mjs";

export function withStore<T>(run: (store: ReturnType<typeof openStore>) => T): T {
  const filename = resolve(process.env.RECRUITER_DB || ".local/recruiter.sqlite");
  const store = openStore({ filename });
  try {
    return run(store);
  } finally {
    store.close();
  }
}
