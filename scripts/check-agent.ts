/**
 * A3/A4 check: watch the live feed until a freshly built specimen plays its
 * interaction script, recording every change the UI SDK bridge reports with
 * source "agent", the caption, and how many cards were hidden from the bridge.
 *   BASE=http://localhost:4417 tsx scripts/check-agent.ts [seconds]
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const seconds = Number(process.argv[2] ?? 60);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("article[data-block-id]", { timeout: 30_000 });
  await page.evaluate(`
    window.__agentChanges = [];
    const hook = setInterval(() => {
      if (!window.__endlessAgent) return;
      clearInterval(hook);
      window.__endlessAgent.subscribe((c) => c.source === "agent" && window.__agentChanges.push({ label: c.label, key: c.key, value: c.value, component: c.component }));
    }, 100);
  `);
  const t0 = Date.now();
  let shot = false;
  let sawPlaying: { id: string | null; hidden: number; total: number; caption: string | null } | null = null;
  while (Date.now() - t0 < seconds * 1000) {
    const s = await page.evaluate(() => {
      const playing = document.querySelector<HTMLElement>("article[data-agent-playing]");
      return {
        id: playing?.dataset.blockId ?? null,
        hidden: document.querySelectorAll("article[data-agent-hidden]").length,
        total: document.querySelectorAll("article[data-block-id]").length,
        caption: playing?.querySelector(".feed-agent")?.textContent ?? null,
      };
    });
    if (s.id) {
      sawPlaying = s;
      if (!shot && s.caption && !s.caption.includes("getting ready")) {
        await page.screenshot({ path: "/tmp/check-agent.png", captureBeyondViewport: false });
        shot = true;
      }
    }
    const changes = (await page.evaluate("window.__agentChanges")) as unknown[];
    if (sawPlaying && !s.id && changes.length) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  console.log("playing card:", sawPlaying);
  console.log("agent changes:", JSON.stringify(await page.evaluate("window.__agentChanges")));
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
