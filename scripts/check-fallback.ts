/**
 * S4.8 check: block the Realtime WebSocket, then confirm the feed still picks
 * up a new block via the /api/feed polling fallback.
 *   BASE=http://localhost:4417 tsx scripts/check-fallback.ts
 */
import { config } from "dotenv";
import puppeteer from "puppeteer-core";

config({ path: ".env.local", quiet: true });

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  // Network.setBlockedURLs doesn't cover WebSockets: point Neon Realtime
  // sockets at a dead port instead, so they never connect.
  // Passed as a string: tsx would inject helpers (__name) that don't exist in the page.
  await page.evaluateOnNewDocument(`
    (() => {
      const Native = window.WebSocket;
      function Blocked(url, protocols) {
        return new Native(String(url).includes("neon.tech") ? "ws://127.0.0.1:9/" : url, protocols);
      }
      Object.assign(Blocked, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
      Blocked.prototype = Native.prototype;
      window.WebSocket = Blocked;
    })();
  `);
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="feed-status"]');
  const status = () => page.$eval('[data-testid="feed-status"]', (e) => e.textContent ?? "");
  const lastId = () => page.$$eval("article[data-block-id]", (els) => Number(els.at(-1)?.getAttribute("data-block-id") ?? 0));
  await new Promise((r) => setTimeout(r, 7_000));
  console.log("after 7 s:", await status(), "| header:", await page.$eval(".live-header", (e) => e.textContent));
  const before = await lastId();

  const { generateBlock } = await import("../lib/generator/generate-block");
  const r = await generateBlock();
  const t0 = Date.now();
  const isDone = () => page.$eval(`article[data-block-id="${r.blockId}"]`, (e) => !e.hasAttribute("data-building")).catch(() => false);
  while (Date.now() - t0 < 15_000 && !(await isDone())) await new Promise((res) => setTimeout(res, 250));
  const seenAfter = Date.now() - t0;
  const doneShown = await isDone();
  void lastId;
  console.log(`new block #${r.blockId} (prev last #${before}) shown as done ${doneShown ? `${seenAfter} ms` : "NOT within 15 s"} after it finished`);
  await browser.close();
  process.exit(doneShown ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
