"use client";

import { useEffect } from "react";

import { SpecView } from "@/components/specimen/spec-view";
import { getAgent } from "@/lib/agent/bridge";
import { FIXTURE_SPECIMENS } from "@/lib/catalog/fixtures/specimens";

export function AgentProbe() {
  useEffect(() => {
    (window as unknown as { __agent: unknown }).__agent = getAgent();
  }, []);
  return (
    <div className="flex flex-col gap-6">
      {FIXTURE_SPECIMENS.map((f) => (
        <div key={f.style} data-fixture={f.style}>
          <SpecView spec={f.spec} />
        </div>
      ))}
    </div>
  );
}
