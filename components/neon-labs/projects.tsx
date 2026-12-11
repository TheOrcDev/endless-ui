/*
 * Neon OSS: the projects that share the Neon lockup and project menu.
 *
 * Ported from copybook.dev (components/neon-labs), built on UI SDK's Menu
 * and Tooltip instead of Base UI. Keep the project list in step with it.
 * To add a project, add an entry below with a mark in `marks.tsx`.
 */
import type { ReactNode } from "react";

import { CopybookMark, EndlessUIMark } from "@/components/neon-labs/marks";

export const NEON_LABS = {
  name: "Neon OSS",
  neonLabel: "neon.com",
  neonUrl: "https://neon.com",
} as const;

export interface LabsProject {
  description: string;
  /** Where the project lives, used when it isn't the current site. */
  href: string;
  id: string;
  /** The project's mark, drawn at the size `className` sets. */
  mark: (className: string) => ReactNode;
  name: string;
}

export const NEON_LABS_PROJECTS = [
  {
    description: "Tested snippets and agent prompts",
    href: "https://copybook.dev",
    id: "copybook",
    mark: (className) => <CopybookMark className={className} />,
    name: "Copybook",
  },
  {
    description: "AI builds UI components, forever",
    href: "https://endless-ui-flame.vercel.app",
    id: "endless-ui",
    // Tall and narrow, so it's sized by height: a touch taller than the 18px Neon mark, nudged
    // down 2px so their tops line up and the fading tail hangs below.
    mark: () => <EndlessUIMark className="h-5.5 w-auto translate-y-0.5" />,
    name: "Endless UI",
  },
] as const satisfies readonly LabsProject[];

export type LabsProjectId = (typeof NEON_LABS_PROJECTS)[number]["id"];
