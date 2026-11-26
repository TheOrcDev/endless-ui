/**
 * Screenshot a specimen with a popup (e.g. a Dropdown) held open.
 *   tsx scripts/shot-open.ts <url> <out.png> <triggerIndex> <specimenIndex>
 * Scrolls the trigger into view, clicks it with real mouse events, then takes
 * a clipped viewport screenshot (no further scrolling, which would close it).
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const [url, out, triggerIdx = "0", specimenIdx = "0"] = process.argv.slice(2);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(url, { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 800));

  const specimen = (await page.$$(".specimen"))[Number(specimenIdx)];
  await specimen.evaluate((el) => el.scrollIntoView({ block: "start" }));
  await new Promise((r) => setTimeout(r, 300));
  const trigger = (await page.$$(".sp-select-trigger"))[Number(triggerIdx)];
  const tb = await trigger.boundingBox();
  const sb = await specimen.boundingBox();
  const y = Math.max(0, sb!.y);
  await page.mouse.move(tb!.x + 20, tb!.y + tb!.height / 2);
  await page.mouse.down(); // Radix Select opens on pointerdown
  await new Promise((r) => setTimeout(r, 250));
  // Capture while held: headless Chrome closes the popup shortly after release.
  const open = await page.evaluate(() => !!document.querySelector('[role="listbox"]'));
  // captureBeyondViewport:false avoids a viewport resize, which Radix treats as "close".
  void sb;
  void y;
  await page.screenshot({ path: out, captureBeyondViewport: false });
  console.log(open ? "listbox open" : "listbox NOT open");
  await page.mouse.up();
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
