/**
 * Check "Copy prompt": clicks the newest card's button, reads the clipboard,
 * lists visible UI SDK toasts and saves a screenshot.
 *   BASE=http://localhost:4417 tsx scripts/check-copy.ts /tmp/out.png
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const out = process.argv[2] ?? "/tmp/check-copy.png";
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  await browser.defaultBrowserContext().overridePermissions(base, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(base, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".feed-copy", { timeout: 30_000 });
  await new Promise((r) => setTimeout(r, 2500));
  const buttons = await page.$$(".feed-copy");
  await buttons[buttons.length - 1].click();
  await new Promise((r) => setTimeout(r, 700));
  console.log("clipboard:", (await page.evaluate(() => navigator.clipboard.readText())).slice(0, 300));
  console.log("toasts:", await page.$$eval('[data-slot="toast"]', (els) => els.map((e) => e.textContent)));
  await page.screenshot({ path: out, captureBeyondViewport: false });
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
