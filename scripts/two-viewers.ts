/**
 * S4.3 check: two independent browsers watch the feed while one block is
 * generated. Records, per browser, when the new card first appears as
 * "building", how many specimen elements it showed while building, and when
 * it turned done.   BASE=http://localhost:4417 tsx scripts/two-viewers.ts
 */
import { config } from "dotenv";
import puppeteer from "puppeteer-core";

config({ path: ".env.local", quiet: true });

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const browsers = await Promise.all([0, 1].map(() => puppeteer.launch({ executablePath: CHROME, headless: true })));
  const pages = await Promise.all(browsers.map((b) => b.newPage()));
  await Promise.all(pages.map((p) => p.goto(base, { waitUntil: "domcontentloaded" })));
  await Promise.all(pages.map((p) => p.waitForFunction(() => document.querySelector('[data-testid="feed-status"]')?.textContent?.startsWith("live"), { timeout: 30_000 })));

  const { generateBlock } = await import("../lib/generator/generate-block");
  const t0 = Date.now();
  const gen = generateBlock();

  type Sample = { t: number; state: "building" | "done"; slots: number };
  const timelines: Sample[][] = [[], []];
  let blockId: number | undefined;
  const result = { done: false };
  gen.then((r) => {
    blockId = r.blockId;
    result.done = true;
  });
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    await Promise.all(
      pages.map(async (p, i) => {
        const s = await p.evaluate(() => {
          const cards = [...document.querySelectorAll<HTMLElement>("article[data-block-id]")];
          const last = cards.at(-1);
          if (!last) return null;
          return { id: Number(last.dataset.blockId), building: last.hasAttribute("data-building"), slots: last.querySelectorAll("[data-slot]").length + last.querySelectorAll(".sf").length };
        });
        if (s && (blockId === undefined || s.id === blockId)) timelines[i].push({ t: Date.now() - t0, state: s.building ? "building" : "done", slots: s.slots });
      }),
    );
    if (result.done && timelines.every((tl) => tl.at(-1)?.state === "done")) break;
    await new Promise((r) => setTimeout(r, 120));
  }
  const r = await gen;
  for (const [i, tl] of timelines.entries()) {
    const mine = tl.filter((s) => s.t >= 0);
    const firstBuilding = mine.find((s) => s.state === "building");
    const firstDone = mine.find((s) => s.state === "done" && s.t > (firstBuilding?.t ?? 0));
    const growth = [...new Set(mine.filter((s) => s.state === "building").map((s) => s.slots))];
    console.log(`viewer ${"AB"[i]}: building seen at ${firstBuilding?.t ?? "never"} ms, element counts while building ${growth.join("→")}, done at ${firstDone?.t ?? "never"} ms`);
  }
  console.log(`generator: block #${r.blockId} ${r.status} in ${r.buildMs} ms`);
  await Promise.all(browsers.map((b) => b.close()));
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
