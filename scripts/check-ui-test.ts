/**
 * "Test UI" check: click Test UI on each card and report what the agent's
 * test run found. Defaults to the dev fixtures page; point it at the live
 * feed to test real blocks (it never sends anything but page loads).
 *   BASE=http://localhost:4417 [ONLY=12,13] tsx scripts/check-ui-test.ts [path] [maxCards]
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const path = process.argv[2] ?? "/dev/test-ui";
  const maxCards = Number(process.argv[3] ?? 99);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  page.on("pageerror", (e) => console.log("[pageerror]", (e as Error).message.split("\n")[0]));
  await page.goto(base + path, { waitUntil: "networkidle2", timeout: 120_000 });
  await page.waitForSelector("article[data-block-id] .feed-test-btn", { timeout: 60_000 });
  const all = (await page.$$eval("article[data-block-id]", (els) => els.map((e) => e.getAttribute("data-block-id")!))).reverse();
  // ONLY=1101,1100 tests just those cards.
  const only = process.env.ONLY?.split(",").map((x) => x.trim());
  const ids = (only ? all.filter((id) => only.includes(id)) : all).slice(0, maxCards);
  const totals = { pass: 0, fail: 0, warn: 0 };
  for (const id of ids) {
    const card = `article[data-block-id="${id}"]`;
    await page.waitForFunction((c) => !document.querySelector(`${c} .feed-test-btn`)?.hasAttribute("disabled"), { timeout: 60_000 }, card);
    // Centre the card first: near the top, the sticky header covers its buttons and swallows the click.
    await page.$eval(card, (el) => el.scrollIntoView({ block: "center" }));
    await page.click(`${card} .feed-test-btn`);
    await page.waitForSelector(`${card} .feed-tests`, { timeout: 10_000 });
    await page.waitForFunction((c) => !document.querySelector(`${c} .feed-test-btn`)?.hasAttribute("data-running") && !!document.querySelector(`${c} .feed-tests-summary`), { timeout: 120_000 }, card);
    const rows = await page.$$eval(`${card} .feed-test`, (els) => els.map((e) => ({ status: e.getAttribute("data-status"), title: e.querySelector(".feed-test-title")?.textContent, detail: e.querySelector(".feed-test-detail")?.textContent })));
    const label = await page.$eval(card, (e) => e.getAttribute("aria-label"));
    const summary = await page.$eval(`${card} .feed-tests-summary`, (e) => e.textContent);
    console.log(`\n#${id} ${label} — ${summary}`);
    for (const r of rows) {
      if (r.status === "pass" || r.status === "fail" || r.status === "warn") totals[r.status]++;
      console.log(`  ${r.status === "pass" ? "✓" : r.status === "fail" ? "✗" : "⚠"} ${r.title} — ${r.detail}`);
    }
    if (process.env.SHOT && id === ids[0]) {
      const el = await page.$(card);
      await el!.screenshot({ path: process.env.SHOT });
    }
  }
  console.log(`\nTOTAL ${ids.length} cards: ${totals.pass} passed, ${totals.fail} failed, ${totals.warn} warnings`);
  await browser.close();
  if (totals.fail) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
