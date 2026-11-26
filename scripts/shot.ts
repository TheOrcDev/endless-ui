/**
 * Headless check helper: open a URL in local Chrome, optionally click a
 * selector, wait, and save a screenshot. Usage:
 *   tsx scripts/shot.ts <url> <out.png> [--click=<selector>] [--wait=<ms>] [--width=<px>] [--full] [--el=<selector>[@index]]
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const [url, out, ...rest] = process.argv.slice(2);
  const flag = (name: string) => rest.find((a) => a.startsWith(`--${name}`))?.split("=").slice(1).join("=");
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: Number(flag("width") ?? 1280), height: 900, deviceScaleFactor: 1 });
  page.on("console", (m) => (m.type() === "error" || m.type() === "warn") && console.log(`[browser ${m.type()}]`, m.text()));
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message));
  await page.goto(url, { waitUntil: "networkidle2" });
  const click = flag("click");
  if (click) await page.click(click);
  await new Promise((r) => setTimeout(r, Number(flag("wait") ?? 500)));
  const el = flag("el");
  if (el) {
    const [sel, idx] = el.split("@");
    const target = (await page.$$(sel))[Number(idx ?? 0)];
    if (!target) throw new Error(`no element ${el}`);
    await target.screenshot({ path: out });
  } else {
    await page.screenshot({ path: out, fullPage: rest.includes("--full") });
  }
  const text = await page.evaluate(() => document.body.innerText.slice(0, 600));
  console.log(text);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
