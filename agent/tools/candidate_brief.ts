import { defineTool } from "eve/tools";
import { z } from "zod";
import { withStore } from "../lib/store";

export default defineTool({
  description: "Get one candidate's attributed panel notes across rounds, current risks and next steps.",
  inputSchema: z.object({ candidateId: z.string().min(1).max(100) }),
  execute({ candidateId }) {
    return withStore(store => store.brief(candidateId));
  },
});
