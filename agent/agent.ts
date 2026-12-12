import { defineAgent } from "eve";
import { modelSettings } from "./lib/model";

export default defineAgent({
  ...modelSettings,
  defaultTools: false,
  approval: ({ session, toolName }) => {
    if (session.auth.initiator?.attributes?.briefOnly === "true" && toolName !== "candidate_brief") return "denied";
  },
});
