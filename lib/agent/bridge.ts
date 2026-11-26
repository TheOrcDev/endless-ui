"use client";

import { createAgent } from "@ui-sdk/react/agent";

type Agent = ReturnType<typeof createAgent>;
let agent: Agent | undefined;

/** One UI SDK agent bridge per page; it registers components as they mount. */
export function getAgent(): Agent {
  if (!agent) {
    agent = createAgent();
    // Dev-only handle for headless checks (scripts/check-agent.ts).
    if (process.env.NODE_ENV !== "production") (window as unknown as { __endlessAgent?: Agent }).__endlessAgent = agent;
  }
  return agent;
}
