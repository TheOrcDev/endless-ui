import { defineParsers, pgTypeOids } from "@neon/realtime/client";
import { drizzleParsers } from "@neon/realtime-drizzle/client";

/**
 * Live rows must decode exactly like the rows Drizzle returns on the server
 * (SSR initialData). Drizzle's `bigserial({ mode: "number" })` yields numbers,
 * but Realtime decodes int8 as a string by default, so override it.
 */
export const liveParsers = defineParsers({
  ...drizzleParsers,
  [pgTypeOids.int8]: (value: string) => Number(value),
});
