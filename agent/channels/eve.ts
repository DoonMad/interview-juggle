import { eveChannel } from "eve/channels/eve";
import { type AuthFn, localDev, placeholderAuth, vercelOidc } from "eve/channels/auth";

const local = localDev();
const briefReader: AuthFn<Request> = async (request) => {
  if (request.headers.get("x-recruiter-mode") !== "brief") return null;
  const caller = await local(request);
  if (!caller) return null;
  return {
    authenticator: "local-dashboard",
    principalType: "user",
    principalId: "dashboard-brief",
    attributes: { briefOnly: "true" },
    allowAgentInfo: false,
    allowToolStubs: false,
  };
};

export default eveChannel({
  auth: [
    briefReader,
    // Lets the eve TUI and your Vercel deployments reach the deployed agent.
    vercelOidc(),
    // Open on localhost for `eve dev` and the REPL; ignored in production.
    localDev(),
    // This placeholder will not allow browser requests in production.
    // Replace it with your app's auth provider, like Auth.js or Clerk,
    // or use none() for a public demo.
    placeholderAuth(),
  ],
});
