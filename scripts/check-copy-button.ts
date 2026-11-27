/**
 * Check the Copy prompt button's feedback with clipboard permission granted
 * and denied (the denied case exercises the textarea fallback).
 *   BASE=http://localhost:4417 tsx scripts/check-copy-button.ts
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  for (const grant of [true, false]) {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
    if (grant) await browser.defaultBrowserContext().overridePermissions(base, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(base, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".feed-copy", { timeout: 30_000 });
    await new Promise((r) => setTimeout(r, 2500));
    // The live feed keeps changing; pin one finished card by id and re-query its button.
    const id = await page.$$eval("article[data-block-id]:not([data-building])", (els) => els.at(-1)?.getAttribute("data-block-id"));
    const sel = `article[data-block-id="${id}"] .feed-copy`;
    await page.$eval(sel, (e) => e.scrollIntoView({ block: "center" }));
    await page.click(sel);
    await new Promise((r) => setTimeout(r, 300));
    const afterClick = await page.$eval(sel, (e) => e.textContent);
    await new Promise((r) => setTimeout(r, 2500));
    const later = await page.$eval(sel, (e) => e.textContent);
    console.log(`clipboard ${grant ? "granted" : "denied"}: after click "${afterClick}", after 2.5 s "${later}"`);
    await browser.close();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
