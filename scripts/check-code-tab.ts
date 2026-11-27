/**
 * Check the Code tab: switch the newest finished card to Code, screenshot it,
 * copy the component and the stylesheet, and print what reached the clipboard.
 *   BASE=http://localhost:4417 tsx scripts/check-code-tab.ts
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  await browser.defaultBrowserContext().overridePermissions(base, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".feed-view", { timeout: 30_000 });
  await new Promise((r) => setTimeout(r, 2500));
  const id = await page.$$eval("article[data-block-id]:not([data-building])", (els) => els.at(-1)?.getAttribute("data-block-id"));
  const card = `article[data-block-id="${id}"]`;
  await page.$eval(card, (e) => e.scrollIntoView({ block: "start" }));
  // New blocks keep arriving (auto-follow scrolls), so re-aim and retry the click.
  for (let attempt = 0; attempt < 4 && !(await page.$(`${card} .code-panel`)); attempt++) {
    const items = await page.$$(`${card} .feed-view-item`); // [Preview, Code]
    await items[1].evaluate((e) => e.scrollIntoView({ block: "center" }));
    await new Promise((r) => setTimeout(r, 300));
    await items[1].click();
    await new Promise((r) => setTimeout(r, 500));
  }
  await page.waitForSelector(`${card} .code-panel`, { timeout: 5_000 });
  await page.$eval(`${card} .code-panel`, (e) => e.scrollIntoView({ block: "start" }));
  await new Promise((r) => setTimeout(r, 800));
  await page.screenshot({ path: "/tmp/check-code-tab.png", captureBeyondViewport: false });
  await page.click(`${card} .code-view:not([hidden]) .feed-copy`);
  await new Promise((r) => setTimeout(r, 400));
  const tsx = await page.evaluate(() => navigator.clipboard.readText());
  console.log(`card #${id} — copied TSX (${tsx.length} chars):\n${tsx.split("\n").slice(0, 14).join("\n")}\n…`);
  console.log("button now:", await page.$eval(`${card} .code-view:not([hidden]) .feed-copy`, (e) => e.textContent));
  const files = await page.$$(`${card} .code-file`); // [tsx, css, install]
  await files[1].click();
  await new Promise((r) => setTimeout(r, 600));
  await page.click(`${card} .code-view:not([hidden]) .feed-copy`);
  await new Promise((r) => setTimeout(r, 400));
  const css = await page.evaluate(() => navigator.clipboard.readText());
  console.log(`copied CSS: ${css.length} chars, starts: ${JSON.stringify(css.slice(0, 60))}`);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
