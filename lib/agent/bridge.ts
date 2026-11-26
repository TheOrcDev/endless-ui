"use client";

import { createAgent } from "@ui-sdk/react/agent";

type Agent = ReturnType<typeof createAgent>;
let agent: Agent | undefined;

/** One UI SDK agent bridge per page; it registers components as they mount. */
export function getAgent(): Agent {
  agent ??= createAgent();
  return agent;
}
