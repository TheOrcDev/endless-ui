/**
 * Interact with the Nth match of a selector, then screenshot the viewport.
 *   tsx scripts/shot-interact.ts <url> <out.png> <selector> <index> <click|hover|hold|focus>
 * Popups (UI SDK top layer) close on viewport resizes, so the capture never resizes.
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const [url, out, selector, index = "0", action = "click"] = process.argv.slice(2);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(selector, { timeout: 30_000 });
  await new Promise((r) => setTimeout(r, 1200));
  const el = (await page.$$(selector))[Number(index)];
  if (!el) throw new Error(`no ${selector}@${index}`);
  await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
  await new Promise((r) => setTimeout(r, 300));
  const box = await el.boundingBox();
  const x = box!.x + Math.min(20, box!.width / 2);
  const y = box!.y + box!.height / 2;
  if (action === "hover") await page.mouse.move(x, y);
  else if (action === "focus") await el.focus();
  else if (action === "hold") {
    await page.mouse.move(x, y);
    await page.mouse.down();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await new Promise((r) => setTimeout(r, 80));
    await page.mouse.up();
  }
  await new Promise((r) => setTimeout(r, 600));
  const open = await page.$$eval("[data-open]", (els) => els.map((e) => e.getAttribute("data-slot")).filter(Boolean));
  console.log("open parts:", open.join(", ") || "none");
  await page.screenshot({ path: out, captureBeyondViewport: false });
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
