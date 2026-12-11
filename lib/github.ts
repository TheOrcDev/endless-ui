import { cacheLife } from "next/cache";

export const GITHUB_REPO = "TheOrcDev/endless-ui";

/**
 * The repository's star count, cached for an hour. A repository that isn't
 * public yet (404) has no public stars, so 0; the real count shows up within
 * the hour once it's open-sourced. `null` when GitHub doesn't answer
 * (rate limit, outage), so the button shows the mark alone.
 */
export async function getStargazersCount(repo = GITHUB_REPO): Promise<number | null> {
  "use cache";
  cacheLife("hours");
  try {
    const response = await fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(5_000),
    });
    if (response.status === 404) return 0;
    if (!response.ok) return null;
    const { stargazers_count: count } = (await response.json()) as { stargazers_count?: unknown };
    return typeof count === "number" ? count : null;
  } catch {
    return null;
  }
}
