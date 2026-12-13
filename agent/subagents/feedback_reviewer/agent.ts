import { defineAgent } from "eve";
import { reviewerSettings } from "../../lib/model";

export default defineAgent({
  tool: false,
  description: "Only for an explicit second review of supplied panel notes. Include role, rounds, dates, panelists, exact notes and any stored question. No lookup or writes.",
  ...reviewerSettings,
  defaultTools: false,
});
