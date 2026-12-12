import { defineSchedule } from "eve/schedules";
import { withStore } from "../lib/store";

export default defineSchedule({
  cron: "0 9 * * 1-5",
  timezone: "Asia/Kolkata",
  run() {
    withStore(store => {
      for (const risk of store.snapshot().risks) {
        store.propose({ interviewId: risk.interviewId, kind: risk.kind, scheduled: true });
      }
    });
  },
});
