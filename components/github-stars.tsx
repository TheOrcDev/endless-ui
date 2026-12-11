"use client";

import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";

/*
 * GitHub Stars, after chanhdai.com/components/github-stars (MIT, ncdai),
 * rebuilt on UI SDK's Tooltip: the repo link with a compact star count, and
 * the exact count in a tooltip.
 */

/** GitHub's mark. It takes the text color. */
export const GitHubMark = ({ className = "size-4" }: { className?: string }) => (
  <svg aria-hidden="true" className={className} viewBox="0 0 24 24">
    <path
      d="M12 0C5.37 0 0 5.372 0 11.997 0 17.3 3.438 21.795 8.205 23.38c.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.725-4.042-1.609-4.042-1.609C4.422 17.77 3.633 17.4 3.633 17.4c-1.087-.744.084-.73.084-.73 1.205.085 1.838 1.237 1.838 1.237 1.07 1.834 2.809 1.304 3.495.997.108-.775.417-1.304.76-1.604-2.665-.3-5.466-1.332-5.466-5.929 0-1.31.465-2.38 1.235-3.219-.135-.303-.54-1.523.105-3.175 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.006 2.04.138 3 .404 2.28-1.551 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.608-2.805 5.623-5.475 5.918.42.36.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.284 0 .315.21.69.825.57C20.565 21.79 24 17.291 24 11.997 24 5.372 18.627 0 12 0"
      fill="currentColor"
    />
  </svg>
);

export interface GitHubStarsProps {
  /** GitHub repository in `owner/repo` format. */
  repo: string;
  /** Number of stars to display; null shows the mark alone. */
  stargazersCount: number | null;
  /** Locales for number formatting. Defaults to "en-US". */
  locales?: Intl.LocalesArgument;
}

export function GitHubStars({ repo, stargazersCount, locales = "en-US" }: GitHubStarsProps) {
  if (stargazersCount === null) {
    return (
      <a
        aria-label={`${repo} on GitHub`}
        className="text-foreground hover:bg-accent focus-visible:ring-ring/50 inline-flex size-8 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
        href={`https://github.com/${repo}`}
        rel="noopener"
        target="_blank"
      >
        <GitHubMark />
      </a>
    );
  }
  const compact = new Intl.NumberFormat(locales, { notation: "compact", compactDisplay: "short" }).format(stargazersCount).toLowerCase();
  const exact = new Intl.NumberFormat(locales).format(stargazersCount);
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <a
            aria-label={`${repo} on GitHub, ${exact} stars`}
            className="text-foreground hover:bg-accent focus-visible:ring-ring/50 inline-flex h-8 items-center gap-1.5 rounded-md pr-1.5 pl-2 transition-colors outline-none focus-visible:ring-2"
            href={`https://github.com/${repo}`}
            rel="noopener"
            target="_blank"
          />
        }
      >
        <GitHubMark />
        <span className="text-muted-foreground text-[0.8125rem]/none tabular-nums" style={{ textBox: "trim-end cap alphabetic" } as React.CSSProperties}>
          {compact}
        </span>
      </TooltipTrigger>
      <TooltipContent
        className="bg-popover text-popover-foreground border-border z-50 rounded-md border px-2 py-1 text-xs tabular-nums shadow-md transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0"
        sideOffset={6}
      >
        {exact} stars
      </TooltipContent>
    </Tooltip>
  );
}
