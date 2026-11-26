import { count } from "drizzle-orm";
import { connection } from "next/server";

import { getDb, schema } from "@/lib/db/client";

export async function GET() {
  await connection();
  const [row] = await getDb().select({ blocks: count() }).from(schema.blocks);
  return Response.json({ ok: true, blocks: row?.blocks ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}
