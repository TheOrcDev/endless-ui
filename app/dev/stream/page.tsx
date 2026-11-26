"use client";

import { JSONUIProvider, Renderer, useUIStream } from "@json-render/react";

import { Button } from "@/components/ui/button";
import { registry } from "@/lib/catalog/registry";

export default function StreamSpikePage() {
  const { spec, isStreaming, rawLines, send, error } = useUIStream({ api: "/api/dev/stream" });
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-semibold">json-render stream spike</h1>
        <Button onClick={() => send("A small card")} disabled={isStreaming}>
          {isStreaming ? "Streaming…" : "Generate"}
        </Button>
        <span className="text-sm text-muted-foreground">{rawLines.length} patch lines</span>
      </div>
      {error && <p className="text-destructive">{error.message}</p>}
      <div className="max-w-md">
        <JSONUIProvider registry={registry}>
          <Renderer spec={spec} registry={registry} loading={isStreaming} />
        </JSONUIProvider>
      </div>
    </div>
  );
}
