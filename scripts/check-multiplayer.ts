/**
 * Multiplayer check (M6.2 + M6.3): three real browsers on the live feed.
 *
 *  1. A and B open the feed at different widths; both see "2 online".
 *  2. A moves its mouse over a card: B draws A's cursor on the same card, at
 *     the same relative spot.
 *  3. A flips a shared control (switch / checkbox / tab / radio / segment):
 *     B sees the new value.
 *  4. C opens the feed afterwards and loads that value too.
 *  5. A flips it back (so the check leaves the wall as it found it).
 *  6. A drags a slider: B sees it move before A lets go; the release is saved.
 *
 * Needs `pnpm dev` and `pnpm dev:presence` (or a deployment).
 *   BASE=http://localhost:4417 tsx scripts/check-multiplayer.ts
 */
import puppeteer, { type Browser, type Page } from "puppeteer-core";

import { identityFor } from "../lib/presence/identity";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = process.env.BASE ?? "http://localhost:3000";

/** Shared controls we know how to read and flip, most common first. */
const CONTROLS = [
  { sel: "[role='switch']", read: "aria-checked" },
  { sel: "[role='checkbox']", read: "aria-checked" },
  { sel: "[role='tab']", read: "aria-selected" },
  { sel: "[role='radio']", read: "aria-checked" },
] as const;

const results: { step: string; ok: boolean; detail: string }[] = [];
const check = (step: string, ok: boolean, detail = "") => {
  results.push({ step, ok, detail });
  console.log(`${ok ? "✓" : "✗"} ${step}${detail ? ` — ${detail}` : ""}`);
};

async function open(browser: Browser, width: number, height = 900): Promise<Page> {
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  page.on("pageerror", (e) => console.log(`[pageerror ${width}]`, (e as Error).message.split("\n")[0]));
  await page.goto(BASE, { waitUntil: "domcontentloaded", timeout: 120_000 });
  await page.waitForFunction(() => document.querySelector('[data-testid="feed-status"]')?.textContent?.startsWith("live"), { timeout: 60_000 });
  return page;
}

const onlineCount = (p: Page) => p.$eval(".live-header", (h) => Number(/(\d+) online/.exec(h.textContent ?? "")?.[1] ?? 0));

async function main() {
  const browsers = await Promise.all([0, 1, 2].map(() => puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] })));
  try {
    // Different widths and heights: the same card lays out differently, so cursors must follow elements, not card fractions.
    const [a, b] = await Promise.all([open(browsers[0], 1280, 900), open(browsers[1], 760, 640)]);

    // 1. Presence
    await Promise.all([a, b].map((p) => p.waitForFunction(() => Number(/(\d+) online/.exec(document.querySelector(".live-header")?.textContent ?? "")?.[1] ?? 0) >= 2, { timeout: 20_000 }).catch(() => null)));
    const [na, nb] = await Promise.all([onlineCount(a), onlineCount(b)]);
    check("both tabs see each other online", na >= 2 && nb >= 2, `A sees ${na}, B sees ${nb}`);

    // Find a finished card with a control we can flip, visible in both.
    const target = await a.evaluate((controls) => {
      const cards = [...document.querySelectorAll<HTMLElement>("article[data-block-id]:not([data-building])")].reverse();
      for (const card of cards) {
        for (const c of controls) {
          const el = card.querySelector<HTMLElement>(`.specimen ${c.sel}:not([aria-disabled='true']):not([data-disabled])`);
          if (!el) continue;
          // Prefer a tab/radio that isn't selected yet, so a click changes the value.
          const all = [...card.querySelectorAll<HTMLElement>(`.specimen ${c.sel}`)];
          const pick = c.read === "aria-checked" && c.sel.includes("switch") ? el : c.read === "aria-checked" && c.sel.includes("checkbox") ? el : all.find((x) => x.getAttribute(c.read) !== "true");
          if (!pick) continue;
          const index = all.indexOf(pick);
          return { id: card.dataset.blockId!, sel: c.sel, read: c.read, index };
        }
      }
      return null;
    }, CONTROLS as unknown as { sel: string; read: string }[]);
    if (!target) throw new Error("no finished card with a switch / checkbox / tab / radio on the wall");
    const card = `article[data-block-id="${target.id}"]`;
    console.log(`  using #${target.id}: ${target.sel} #${target.index}`);
    for (const p of [a, b]) await p.$eval(card, (el) => el.scrollIntoView({ block: "center" }));
    // Wait until B has told the server it can see the card (dev builds expose the client), else a fixed pause.
    await b
      .waitForFunction((id) => (window as unknown as { __endlessPresence?: { interest: number[] } }).__endlessPresence?.interest.includes(Number(id)), { timeout: 3_000 }, target.id)
      .catch(() => new Promise((r) => setTimeout(r, 800)));

    // 2. Cursor
    const boxA = (await (await a.$(card))!.boundingBox())!;
    const fx = 0.3;
    const fy = 0.4;
    for (let i = 0; i <= 6; i++) await a.mouse.move(boxA.x + boxA.width * (fx - 0.06 + i * 0.01), boxA.y + boxA.height * fy, { steps: 2 });
    const seen = await b
      .waitForFunction((c) => !!document.querySelector(`${c} .presence-cursor`), { timeout: 5_000 }, card)
      .then(() => true)
      .catch(() => false);
    let where = "";
    if (seen) {
      await new Promise((r) => setTimeout(r, 700)); // let it ease into place
      const rel = await b.$eval(card, (el) => {
        const r = el.getBoundingClientRect();
        const cur = el.querySelector<HTMLElement>(".presence-cursor")!.getBoundingClientRect();
        return { x: (cur.left - r.left) / r.width, y: (cur.top - r.top) / r.height };
      });
      where = `B draws it at ${(rel.x * 100).toFixed(0)}% × ${(rel.y * 100).toFixed(0)}% (A at ${fx * 100}% × ${fy * 100}%)`;
      check("B sees A's cursor on the same card, same spot", Math.abs(rel.x - fx) < 0.04 && Math.abs(rel.y - fy) < 0.04, where);
    } else check("B sees A's cursor on the same card, same spot", false, "no cursor drawn within 5 s");
    // 2b. Pointing at a control: B's cursor tip must land on the same spot of the same control.
    const ctrl = `${card} .specimen ${target.sel}`;
    for (const [px, py] of [
      [0.5, 0.5],
      [0.2, 0.8],
    ]) {
      const r = (await (await a.$$(ctrl))[target.index].boundingBox())!;
      await a.mouse.move(r.x + r.width * px - 30, r.y + r.height * py - 20);
      await a.mouse.move(r.x + r.width * px, r.y + r.height * py, { steps: 4 });
      await new Promise((res) => setTimeout(res, 900)); // a tick, the bus and the easing
      const miss = await b.evaluate(
        (sel, i, c, fx2, fy2) => {
          const el = document.querySelectorAll<HTMLElement>(sel)[i as number];
          const cur = document.querySelector<HTMLElement>(`${c} .presence-cursor`);
          if (!el || !cur) return null;
          const er = el.getBoundingClientRect();
          const cr = cur.getBoundingClientRect();
          return Math.hypot(cr.left - (er.left + er.width * (fx2 as number)), cr.top - (er.top + er.height * (fy2 as number)));
        },
        ctrl,
        target.index,
        card,
        px,
        py,
      );
      check(`B's cursor lands on the control A points at (${px * 100}% × ${py * 100}% of it)`, miss !== null && miss <= 3, miss === null ? "no cursor" : `${miss.toFixed(1)} px off`);
    }
    const name = seen ? await b.$eval(`${card} .presence-name`, (e) => e.textContent) : null;
    const myId = await a.evaluate(() => (window as unknown as { __endlessPresence?: { me: string | null } }).__endlessPresence?.me ?? null);
    const me = myId ? identityFor(myId).name : null;
    check("the cursor carries A's generated name", !!name && name === me, `B shows "${name}", A is "${me}"`);

    // 3. Shared state
    const read = (p: Page) => p.$$eval(`${card} .specimen ${target.sel}`, (els, attr, i) => els[i as number]?.getAttribute(attr as string), target.read, target.index);
    const before = await read(a);
    const t0 = Date.now();
    await a.$$eval(`${card} .specimen ${target.sel}`, (els, i) => (els[i as number] as HTMLElement).scrollIntoView({ block: "center" }), target.index);
    const handles = await a.$$(`${card} .specimen ${target.sel}`);
    await handles[target.index].click();
    const afterA = await read(a);
    const flipped = await b
      .waitForFunction(
        (c, sel, attr, i, want) => document.querySelectorAll(`${c} .specimen ${sel}`)[i as number]?.getAttribute(attr as string) === want,
        { timeout: 5_000, polling: 25 },
        card,
        target.sel,
        target.read,
        target.index,
        afterA,
      )
      .then(() => true)
      .catch(() => false);
    check("A's change shows up in B", flipped && afterA !== before, `${target.read}: ${before} → ${afterA} in A; B ${flipped ? `followed in ${Date.now() - t0} ms` : "did not follow"}`);

    // 4. Late joiner
    const c = await open(browsers[2], 1024);
    const late = await c.waitForFunction((cc, sel, attr, i, want) => document.querySelectorAll(`${cc} .specimen ${sel}`)[i as number]?.getAttribute(attr as string) === want, { timeout: 10_000 }, card, target.sel, target.read, target.index, afterA).then(() => true).catch(() => false);
    check("a tab opened later loads the shared value", late);

    // 5. Put it back (switches/checkboxes only; a tab/radio stays on the new choice).
    if (target.sel.includes("switch") || target.sel.includes("checkbox")) {
      await (await a.$$(`${card} .specimen ${target.sel}`))[target.index].click();
      await new Promise((r) => setTimeout(r, 1_000));
      check("A flips it back for everyone", (await read(c)) === before, `C now reads ${await read(c)}`);
    }

    // 6. Live drag (M6.4): while A holds a slider thumb, B already sees it move; the release is saved.
    const sliderCard = await a.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLElement>("article[data-block-id]:not([data-building])")].reverse();
      return cards.find((c) => c.querySelector(".specimen [role='slider'][aria-valuenow]:not([aria-disabled='true'])") && !c.querySelector(".specimen [role='slider'] ~ [role='slider']"))?.dataset.blockId ?? null;
    });
    if (sliderCard) {
      const sc = `article[data-block-id="${sliderCard}"]`;
      for (const p of [a, b]) await p.$eval(sc, (el) => el.scrollIntoView({ block: "center" }));
      await b
        .waitForFunction((id) => (window as unknown as { __endlessPresence?: { interest: number[] } }).__endlessPresence?.interest.includes(Number(id)), { timeout: 3_000 }, sliderCard)
        .catch(() => new Promise((r) => setTimeout(r, 800)));
      const thumb = (await a.$(`${sc} .specimen [role='slider'][aria-valuenow]`))!;
      const tb = (await thumb.boundingBox())!;
      const start = await b.$eval(`${sc} .specimen [role='slider'][aria-valuenow]`, (e) => e.getAttribute("aria-valuenow"));
      await a.mouse.move(tb.x + tb.width / 2, tb.y + tb.height / 2);
      await a.mouse.down();
      const goRight = Number(start) < 50;
      for (let i = 1; i <= 8; i++) await a.mouse.move(tb.x + tb.width / 2 + (goRight ? 1 : -1) * i * 12, tb.y + tb.height / 2, { steps: 2 });
      const mid = await b
        .waitForFunction((sel, was) => document.querySelector(sel)?.getAttribute("aria-valuenow") !== was, { timeout: 3_000, polling: 25 }, `${sc} .specimen [role='slider'][aria-valuenow]`, start)
        .then(() => b.$eval(`${sc} .specimen [role='slider'][aria-valuenow]`, (e) => e.getAttribute("aria-valuenow")))
        .catch(() => null);
      check("B sees A's slider move mid-drag", mid !== null, `B: ${start} → ${mid} while A still holds it`);
      await a.mouse.up();
      const final = await a.$eval(`${sc} .specimen [role='slider'][aria-valuenow]`, (e) => e.getAttribute("aria-valuenow"));
      await new Promise((r) => setTimeout(r, 2_000));
      const cFinal = await c.$eval(`${sc} .specimen [role='slider'][aria-valuenow]`, (e) => e.getAttribute("aria-valuenow")).catch(() => null);
      // ±1: a colour picker's hue slider round-trips through the saved hex value.
      check("the released value is saved for everyone", cFinal !== null && Math.abs(Number(cFinal) - Number(final)) <= 1, `A let go at ${final}; C reads ${cFinal}`);
    } else console.log("  (no single-slider card on the wall: skipped the drag check)");

    // Cursor leaves when A moves off the cards.
    await a.mouse.move(2, 2);
    const hidden = await b.waitForFunction((cc) => !document.querySelector(`${cc} .presence-cursor`), { timeout: 5_000 }, card).then(() => true).catch(() => false);
    check("A's cursor disappears when it leaves the cards", hidden);
  } finally {
    await Promise.all(browsers.map((x) => x.close()));
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  if (failed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
