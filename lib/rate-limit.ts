/**
 * Tiny in-memory token bucket, per function instance. Not global (that is
 * what the Vercel WAF rule in README is for), but Fluid compute reuses
 * instances, so it blunts floods from one client cheaply.
 */
export function createRateLimiter({ capacity, refillPerSec, maxKeys = 10_000 }: { capacity: number; refillPerSec: number; maxKeys?: number }) {
  const buckets = new Map<string, { tokens: number; at: number }>();
  return function take(key: string, now = Date.now()): boolean {
    const b = buckets.get(key) ?? { tokens: capacity, at: now };
    b.tokens = Math.min(capacity, b.tokens + ((now - b.at) / 1000) * refillPerSec);
    b.at = now;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    buckets.delete(key);
    buckets.set(key, b); // keep most-recent keys at the end
    if (buckets.size > maxKeys) buckets.delete(buckets.keys().next().value as string);
    return ok;
  };
}

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(req: Request): string {
  return req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
