/** Where this deployment can reach itself (for the generator hand-off). */
export function selfBaseUrl(): string {
  if (process.env.GENERATOR_BASE_URL) return process.env.GENERATOR_BASE_URL.replace(/\/$/, "");
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

export function generatorSecret(): string | null {
  return process.env.GENERATOR_SECRET?.trim() || null;
}

/** Constant-time-ish comparison for the shared secret header. */
export function isAuthorized(req: Request): boolean {
  const secret = generatorSecret();
  const got = req.headers.get("x-generator-secret") ?? "";
  if (!secret) return process.env.NODE_ENV !== "production"; // dev convenience only
  if (got.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < secret.length; i++) diff |= got.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}

/** Ask a fresh function invocation to continue generating. Fire-and-forget. */
export async function triggerContinue(): Promise<void> {
  const headers: Record<string, string> = { "x-generator-secret": generatorSecret() ?? "" };
  // Lets the hand-off pass Vercel Deployment Protection on preview deployments.
  if (process.env.VERCEL_AUTOMATION_BYPASS_SECRET) headers["x-vercel-protection-bypass"] = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
  try {
    await fetch(`${selfBaseUrl()}/api/generator/continue`, { method: "POST", headers, signal: AbortSignal.timeout(5_000) });
  } catch (err) {
    console.warn("[generator] hand-off failed; the next heartbeat will restart generation", err);
  }
}
