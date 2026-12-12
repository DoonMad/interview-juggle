import { defineAgent } from "eve";
import { modelSettings } from "../../lib/model";

export default defineAgent({
  description: "Review attributed panel observations and identify one precise clarification question.",
  ...modelSettings,
  defaultTools: false,
});
