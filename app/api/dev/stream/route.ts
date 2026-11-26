import { streamText } from "ai";

import { helloSpec } from "@/lib/ai/fixtures/hello";
import { createReplayModel } from "@/lib/ai/replay-model";
import { catalog } from "@/lib/catalog/catalog";

/** Dev-only: stream a spec through the AI SDK (replay model) for the json-render spike. */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const { prompt } = (await req.json()) as { prompt?: string };
  const result = streamText({
    model: createReplayModel(() => helloSpec),
    system: catalog.prompt(),
    prompt: prompt ?? "A small card",
  });
  return result.toTextStreamResponse();
}
