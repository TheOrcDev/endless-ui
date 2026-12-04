import { GitHubStars } from "@/components/github-stars";
import { NeonLabsLockup } from "@/components/neon-labs/labs-lockup";
import { getStargazersCount, GITHUB_REPO } from "@/lib/github";

/** Where the feed portals its live status (live dot, viewers, block count). */
export const NAV_STATUS_ID = "site-nav-status";

/** The repo link with its star count; nothing while GitHub can't see the repo (it's private). */
async function GitHubLink() {
  const count = await getStargazersCount();
  return count === null ? null : <GitHubStars repo={GITHUB_REPO} stargazersCount={count} />;
}

/**
 * A full-width bar with a hairline under it, like copybook.dev's (and
 * neon.com's): the Neon Labs lockup on the left, live status and GitHub on
 * the right. Kept away from the UI SDK agent bridge, like the card headers.
 */
export const SiteNav = () => (
  <header className="site-nav bg-background border-border fixed inset-x-0 top-0 z-40 border-b" data-agent-hidden="">
    <nav aria-label="Main" className="flex h-14 items-center justify-between gap-3 px-5 sm:gap-6 md:px-8">
      <NeonLabsLockup current="endless-ui" fullWidthMenu />
      <div className="flex items-center gap-2 sm:gap-3">
        <div id={NAV_STATUS_ID} className="flex items-center" />
        <GitHubLink />
      </div>
    </nav>
  </header>
);
