import type { Spec } from "@json-render/core";
import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { Suspense } from "react";

import { SpecView } from "@/components/specimen/spec-view";
import { getDb, schema } from "@/lib/db/client";

async function LatestBlocks() {
  await connection();
  const rows = await getDb().select().from(schema.blocks).where(eq(schema.blocks.status, "done")).orderBy(desc(schema.blocks.id)).limit(5);
  if (rows.length === 0) return <p className="text-muted-foreground">No finished blocks yet — run `pnpm gen:once`.</p>;
  return rows.map((b) => (
    <div key={b.id} className="flex flex-col gap-2">
      <p className="text-xs text-muted-foreground">
        #{b.id} · {b.component} · {b.style_label} · {b.model} · {b.build_ms} ms
      </p>
      <SpecView spec={b.spec as Spec} />
    </div>
  ));
}

export default function BlocksPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-semibold">Latest generated blocks (from the database)</h1>
      <Suspense fallback={<p>Loading…</p>}>
        <LatestBlocks />
      </Suspense>
    </div>
  );
}
