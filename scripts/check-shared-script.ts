/**
 * Shared AI script check: two browsers watch a new specimen finish. The
 * generator drives one script run for everyone, so both tabs should show
 * the same steps at about the same moment, and a tab opened after the run
 * should load the values the script left behind.
 *
 *   BASE=http://localhost:4417 tsx scripts/check-shared-script.ts
 */
import puppeteer, { type Page } from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = process.env.BASE ?? "http://localhost:3000";

async function open(width: number) {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width, height: 900 });
  page.on("pageerror", (e) => console.log(`[pageerror ${width}]`, (e as Error).message.split("\n")[0]));
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="feed-status"]')?.textContent?.startsWith("live"), { timeout: 60_000 });
  return { browser, page };
}

/** Record when each step badge ("· i/n") first appears on any card. */
async function watchSteps(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __steps: Record<string, number> };
    w.__steps = {};
    new MutationObserver(() => {
      for (const card of document.querySelectorAll<HTMLElement>("article[data-block-id]")) {
        const step = card.querySelector(".feed-agent-step")?.textContent?.match(/(\d+)\/(\d+)/);
        if (!step) continue;
        const k = `${card.dataset.blockId}:${step[1]}`;
        w.__steps[k] ??= Date.now();
      }
    }).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}

/** Every shared control's visible state on a card (free-text fields are local, so they're left out). */
const SHARED = ["[role='switch']", "[role='checkbox']", "[role='tab']", "[role='radio']", "[role='slider']", "[aria-pressed]", "[role='option']", "input[aria-label='Hex']"];
const controlState = (page: Page, id: string) =>
  page.$$eval(SHARED.map((s) => `article[data-block-id="${id}"] .specimen ${s}`).join(", "), (els) =>
    els
      .map((e) => `${e.getAttribute("role") ?? e.tagName.toLowerCase()}=${e.getAttribute("aria-checked") ?? e.getAttribute("aria-selected") ?? e.getAttribute("aria-valuenow") ?? e.getAttribute("aria-pressed") ?? (e as HTMLInputElement).value}`)
      .join(" "),
  );

async function main() {
  const [a, b] = await Promise.all([open(1280), open(900)]);
  try {
    await Promise.all([watchSteps(a.page), watchSteps(b.page)]);
    console.log("waiting for a specimen with a script to finish and play (up to 3 min)…");
    const handle = await a.page.waitForFunction(
      () => {
        const w = window as unknown as { __steps: Record<string, number> };
        const done = Object.keys(w.__steps).map((k) => k.split(":"));
        const byBlock = new Map<string, number>();
        for (const [id, i] of done) byBlock.set(id, Math.max(byBlock.get(id) ?? 0, Number(i)));
        for (const [id, max] of byBlock) if (max >= 1) return id;
        return null;
      },
      { timeout: 180_000, polling: 250 },
    );
    const id = (await handle.jsonValue()) as string;
    await new Promise((r) => setTimeout(r, 6_000)); // let the run finish
    const [sa, sb] = await Promise.all([a.page.evaluate(() => (window as unknown as { __steps: Record<string, number> }).__steps), b.page.evaluate(() => (window as unknown as { __steps: Record<string, number> }).__steps)]);
    const keys = Object.keys(sa).filter((k) => k.startsWith(`${id}:`) && sb[k]);
    const skews = keys.map((k) => Math.abs(sa[k] - sb[k]));
    console.log(`#${id}: steps seen in both tabs: ${keys.length}; skew per step (ms): ${skews.join(", ")}`);
    const okSync = keys.length >= 1 && Math.max(...skews) < 600;
    console.log(`${okSync ? "✓" : "✗"} both tabs played the same steps together (max skew ${Math.max(...skews)} ms)`);

    const before = await controlState(a.page, id);
    const c = await open(1024);
    await c.page.waitForSelector(`article[data-block-id="${id}"]`);
    await new Promise((r) => setTimeout(r, 2_000));
    const late = await controlState(c.page, id);
    const okLate = before === late && before.length > 0;
    console.log(`${okLate ? "✓" : "✗"} a tab opened after the run shows the script's result\n    A: ${before}\n    C: ${late}`);
    await c.browser.close();
    if (!okSync || !okLate) process.exitCode = 1;
  } finally {
    await Promise.all([a.browser.close(), b.browser.close()]);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
