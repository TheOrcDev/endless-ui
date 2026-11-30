import { sealBlockState, sealBuildingPatches, sealFeedBlocks } from "@/lib/feed/live";

const noStore = { "Cache-Control": "private, no-store" };

/**
 * Renew a sealed live query (they expire after ~60 s). The feed is public and
 * identical for everyone, so there is no auth — but the client can only ask
 * for one of the three fixed queries.
 */
export async function POST(req: Request) {
  const { query } = (await req.json().catch(() => ({}))) as { query?: string };
  if (query === "blocks") return Response.json(await sealFeedBlocks(), { headers: noStore });
  if (query === "patches") return Response.json(await sealBuildingPatches(), { headers: noStore });
  if (query === "state") return Response.json(await sealBlockState(), { headers: noStore });
  return Response.json({ error: "unknown query" }, { status: 400, headers: noStore });
}
