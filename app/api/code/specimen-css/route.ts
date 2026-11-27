import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * The shared skin stylesheet behind every exported specimen (Code tab). Read
 * synchronously so the route is prerendered at build time as a static file.
 */
export function GET() {
  const css = readFileSync(join(process.cwd(), "app/specimen.css"), "utf8");
  const header = `/* specimen.css — shared skin for Endless UI specimens (tokens, effect presets,
   UI SDK component styles). Add once to your project; every exported specimen uses it. */\n\n`;
  return new Response(header + css, { headers: { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
