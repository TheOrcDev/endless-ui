import { createNeon } from "@neon/ai-sdk-provider";
import type { LanguageModel } from "ai";

import { FIXTURE_SPECIMENS, type FixtureSpecimen } from "@/lib/catalog/fixtures/specimens";

import { createReplayModel } from "./replay-model";

export const REPLAY_MODEL_ID = "replay";

/** The configured generation model id (`replay` until real model access exists). */
export function generationModelId(): string {
  return process.env.GENERATION_MODEL?.trim() || REPLAY_MODEL_ID;
}

export const isReplay = (id = generationModelId()) => id === REPLAY_MODEL_ID;

let neon: ReturnType<typeof createNeon> | undefined;

/** Build the language model for one generation. Replay streams the given fixture. */
export function languageModel(id: string, replayFixture?: FixtureSpecimen): LanguageModel {
  if (isReplay(id)) {
    const fixture = replayFixture ?? FIXTURE_SPECIMENS[0];
    return createReplayModel(() => fixture.spec, { chunkDelayInMs: 22 });
  }
  neon ??= createNeon({ baseURL: process.env.NEON_AI_GATEWAY_BASE_URL, apiKey: process.env.NEON_AI_GATEWAY_TOKEN });
  return neon(id);
}
