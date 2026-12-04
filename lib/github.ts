import { cacheLife } from "next/cache";

export const GITHUB_REPO = "TheOrcDev/endless-ui";

/**
 * The repository's star count, cached for an hour. `null` when GitHub doesn't
 * answer: a private repository (404), or a rate-limited request.
 */
export async function getStargazersCount(repo = GITHUB_REPO): Promise<number | null> {
  "use cache";
  cacheLife("hours");
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) return null;
    const { stargazers_count: count } = (await response.json()) as { stargazers_count?: unknown };
    return typeof count === "number" ? count : null;
  } catch {
    return null;
  }
}
