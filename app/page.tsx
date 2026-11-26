import { connection } from "next/server";
import { Suspense } from "react";

import { Feed } from "@/components/feed/feed";
import { RealtimeRoot } from "@/components/feed/realtime-root";
import { loadFeed } from "@/lib/feed/live";
import { realtimeUrl } from "@/lib/realtime/server";

async function LiveFeed() {
  // Request time only: sealed queries are short-lived bearer tokens — never prerender them.
  await connection();
  const { blocks, patches, blocksQuery, patchesQuery } = await loadFeed();
  return (
    <RealtimeRoot key={blocksQuery.queryFingerprint} url={realtimeUrl()}>
      <Feed blocksQuery={blocksQuery} patchesQuery={patchesQuery} initialBlocks={blocks} initialPatches={patches} />
    </RealtimeRoot>
  );
}

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 p-6">
      <h1 className="font-mono text-2xl font-semibold tracking-tight">Endless UI</h1>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Connecting…</p>}>
        <LiveFeed />
      </Suspense>
    </main>
  );
}
