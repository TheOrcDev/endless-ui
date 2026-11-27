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
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 pb-6">
      <Suspense fallback={<p className="py-4 text-sm text-muted-foreground">Connecting to the wall…</p>}>
        <LiveFeed />
      </Suspense>
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        Built with{" "}
        <a href="https://ui-sdk.dev" target="_blank" rel="noreferrer" className="font-medium text-foreground underline underline-offset-4 hover:opacity-80">
          UISDK
        </a>{" "}
        and{" "}
        <a
          href="https://neon.com/docs/realtime/overview"
          target="_blank"
          rel="noreferrer"
          className="font-medium text-foreground underline underline-offset-4 hover:opacity-80"
        >
          Neon Realtime
        </a>
      </footer>
    </main>
  );
}
