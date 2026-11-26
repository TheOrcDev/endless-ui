import type { Spec } from "@json-render/core";
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

import { specToJsonl } from "./spec-stream";

/**
 * A stand-in language model that "generates" a pre-written spec as a stream
 * of JSONL text deltas with realistic pacing. Lets the whole pipeline
 * (patches → Postgres → Realtime → renderer) run without model access.
 */
export function createReplayModel(pickSpec: () => Spec, opts: { chunkDelayInMs?: number } = {}) {
  return new MockLanguageModelV4({
    provider: "replay",
    modelId: "replay",
    doStream: async () => {
      const text = specToJsonl(pickSpec());
      const deltas: string[] = [];
      for (let i = 0; i < text.length; ) {
        const size = 8 + Math.floor(Math.random() * 24);
        deltas.push(text.slice(i, i + size));
        i += size;
      }
      const outputTokens = Math.ceil(text.length / 4);
      return {
        stream: simulateReadableStream({
          initialDelayInMs: 300,
          chunkDelayInMs: opts.chunkDelayInMs ?? 25,
          chunks: [
            { type: "text-start" as const, id: "t" },
            ...deltas.map((delta) => ({ type: "text-delta" as const, id: "t", delta })),
            { type: "text-end" as const, id: "t" },
            {
              type: "finish" as const,
              finishReason: { unified: "stop" as const, raw: undefined },
              usage: {
                inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
                outputTokens: { total: outputTokens, text: outputTokens, reasoning: undefined },
              },
            },
          ],
        }),
      };
    },
  });
}
