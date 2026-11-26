import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import * as schema from "./schema";

function databaseUrl() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return url;
}

let instance: ReturnType<typeof create> | undefined;
function create() {
  return drizzle(neon(databaseUrl()), { schema });
}

/** Lazily created so `next build` never needs a database. */
export function getDb() {
  return (instance ??= create());
}

export { schema };
