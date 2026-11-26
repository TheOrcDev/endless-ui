/**
 * Run agent-bridge steps against /dev/agent (all fixtures) and print results.
 *   BASE=http://localhost:4417 tsx scripts/agent-act.ts '<json steps array>'
 */
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

type ActResult = { ok: boolean; error?: { message: string }; steps: { ref: string; changes?: unknown[] }[] };

async function main() {
  const base = process.env.BASE ?? "http://localhost:3000";
  const steps = JSON.parse(process.argv[2] ?? "[]") as { ref: string; action: string; args?: unknown[] }[];
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true });
  const page = await browser.newPage();
  await page.goto(`${base}/dev/agent`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => (window as unknown as { __agent?: unknown }).__agent, { timeout: 30_000 });
  await new Promise((r) => setTimeout(r, 2500));
  for (const step of steps) {
    const r = await page.evaluate((s) => (window as unknown as { __agent: { act(x: unknown): Promise<ActResult> } }).__agent.act({ steps: [s] }), step);
    console.log(`${step.ref} ${step.action} ${JSON.stringify(step.args ?? [])}:`, r.ok ? `ok ${JSON.stringify(r.steps[0]?.changes ?? []).slice(0, 160)}` : `ERR ${r.error?.message.slice(0, 220)}`);
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
