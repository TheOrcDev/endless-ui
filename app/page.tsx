import { connection } from "next/server";
import { Suspense } from "react";

import { Feed } from "@/components/feed/feed";
import { SiteNav } from "@/components/site-nav";
import { RealtimeRoot } from "@/components/feed/realtime-root";
import { loadFeed } from "@/lib/feed/live";
import { multiplayerEnabled } from "@/lib/presence/server";
import { realtimeUrl } from "@/lib/realtime/server";

/**
 * Where the browser opens the presence socket. Production: this site's
 * /api/presence. `next dev` can't upgrade WebSockets, so development uses the
 * local presence server (`pnpm dev:presence`) unless PRESENCE_URL says otherwise.
 */
function presenceUrl(): string | null {
  if (process.env.PRESENCE_URL) return process.env.PRESENCE_URL;
  return process.env.NODE_ENV === "development" ? "ws://localhost:3001/api/presence" : null;
}

async function LiveFeed() {
  // Request time only: sealed queries are short-lived bearer tokens — never prerender them.
  await connection();
  const { blocks, patches, state, blocksQuery, patchesQuery, stateQuery } = await loadFeed().catch((err) => {
    console.error("[feed] failed to load the wall", err);
    throw err;
  });
  return (
    <RealtimeRoot key={blocksQuery.queryFingerprint} url={realtimeUrl()}>
      <Feed
        blocksQuery={blocksQuery}
        patchesQuery={patchesQuery}
        stateQuery={stateQuery}
        initialBlocks={blocks}
        initialPatches={patches}
        initialState={state}
        multiplayer={multiplayerEnabled()}
        presenceUrl={presenceUrl()}
      />
    </RealtimeRoot>
  );
}

export default function Home() {
  return (
    <>
    <SiteNav />
    {/* pt-20: clears the fixed 56px nav with the usual gap. */}
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 pt-20 pb-6">
      <h1 className="sr-only">Endless UI: AI builds UI components with ui-sdk, forever.</h1>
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
    </>
  );
}
