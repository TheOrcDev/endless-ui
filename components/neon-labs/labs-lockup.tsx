"use client";

import { useState } from "react";

import { LabsMenu } from "@/components/neon-labs/labs-menu";
import { NeonMarkLink } from "@/components/neon-labs/neon-mark-link";
import { NEON_LABS_PROJECTS } from "@/components/neon-labs/projects";
import type { LabsProjectId } from "@/components/neon-labs/projects";
import { useHoverMenu } from "@/components/neon-labs/use-hover-menu";
import { cn } from "@/lib/utils";

/**
 * The shared Neon Labs lockup (as on copybook.dev): the Neon mark, a faint
 * green line, then the current project, whose chevron opens the other Neon
 * Labs projects.
 */
export const NeonLabsLockup = ({
  className,
  current,
  fullWidthMenu = false,
  homeHref = "/",
}: {
  className?: string;
  current: LabsProjectId;
  /** Opens the menu as a panel across the header the lockup sits in. */
  fullWidthMenu?: boolean;
  /** The current project's home page. */
  homeHref?: string;
}) => {
  // State, not a ref: UI SDK popups take the anchor element itself.
  const [lockup, setLockup] = useState<HTMLDivElement | null>(null);
  const menu = useHoverMenu();
  const project = NEON_LABS_PROJECTS.find((entry) => entry.id === current);
  if (!project) return null;

  return (
    <div className={cn("group/labs flex items-center gap-3", className)} ref={setLockup}>
      <NeonMarkLink anchor={lockup} />
      <span aria-hidden="true" className="labs-divider group-hover/labs:labs-divider-lit" />
      {/* Resting on the project name or the chevron opens the menu. */}
      <div className="flex items-center gap-1" {...menu.hoverProps}>
        <a
          className="text-foreground focus-visible:ring-ring/50 flex items-center gap-2 rounded-sm whitespace-nowrap outline-none focus-visible:ring-2"
          href={homeHref}
        >
          {project.mark("size-5")}
          <span className="text-nav font-medium">{project.name}</span>
        </a>
        <LabsMenu
          anchor={lockup}
          current={current}
          fullWidth={fullWidthMenu}
          homeHref={homeHref}
          hoverProps={menu.hoverProps}
          onOpenChange={menu.handleOpenChange}
          open={menu.open}
        />
      </div>
    </div>
  );
};
