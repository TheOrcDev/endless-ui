"use client";

import { Menu, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import type { PointerEventHandler } from "react";

import { NEON_LABS, NEON_LABS_PROJECTS } from "@/components/neon-labs/projects";
import type { LabsProject, LabsProjectId } from "@/components/neon-labs/projects";
import { cn } from "@/lib/utils";

const externalProps = { rel: "noopener noreferrer", target: "_blank" } as const;

const itemClass = "data-highlighted:bg-accent flex cursor-pointer gap-3 rounded-md px-2 py-2 outline-none";

/** A popover under the lockup, sized to its list. */
const popoverClass =
  "bg-popover text-popover-foreground border-border w-72 origin-(--transform-origin) rounded-lg border p-1.5 shadow-md data-ending-style:scale-95 data-starting-style:scale-95";

/** A panel across the whole header, like eve.dev's, that fades the page under it. */
const panelClass =
  "bg-background text-foreground border-border relative w-(--anchor-width) border-b after:bg-background/60 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-screen after:content-[''] data-ending-style:-translate-y-1 data-starting-style:-translate-y-1";

const ProjectLink = ({ homeHref, isCurrent, layout, project }: { homeHref: string; isCurrent: boolean; layout: "panel" | "popover"; project: LabsProject }) => {
  const isPanel = layout === "panel";
  return (
    <MenuItem
      aria-current={isCurrent ? "page" : undefined}
      className={cn(itemClass, isPanel && "px-3 py-3 sm:w-64 xl:w-80")}
      label={project.name}
      render={isCurrent ? <a href={homeHref} /> : <a href={project.href} {...externalProps} />}
    >
      {/* Right-aligned, so a narrow mark sits as close to its name as the square ones. */}
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-end">{project.mark("size-5")}</span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className={cn("flex items-center gap-1.5 font-medium", isPanel ? "text-base" : "text-sm")}>
          {project.name}
          {isCurrent ? (
            <span className="bg-muted text-muted-foreground rounded-sm px-1.5 py-px text-xs font-normal">Current</span>
          ) : (
            <ArrowUpRight aria-hidden="true" className="text-muted-foreground size-3" />
          )}
        </span>
        <span className={cn("text-muted-foreground", isPanel ? "text-sm" : "text-xs")}>{project.description}</span>
      </span>
    </MenuItem>
  );
};

/** The chevron and the list of Neon Labs projects it opens (UI SDK Menu). */
export const LabsMenu = ({
  anchor,
  current,
  fullWidth,
  homeHref,
  hoverProps,
  onOpenChange,
  open,
}: {
  /** The lockup, so the popover lines up with its left edge. */
  anchor: HTMLElement | null;
  current: LabsProjectId;
  /** Spans the header the lockup sits in instead of hanging under it. */
  fullWidth: boolean;
  homeHref: string;
  /** Keeps a hover-opened menu open while the pointer is over it. */
  hoverProps: { onPointerEnter: PointerEventHandler; onPointerLeave: PointerEventHandler };
  onOpenChange: (open: boolean, details: { reason: string }) => void;
  open: boolean;
}) => {
  const layout = fullWidth ? "panel" : "popover";
  const projects = NEON_LABS_PROJECTS.map((project) => (
    <ProjectLink homeHref={homeHref} isCurrent={project.id === current} key={project.id} layout={layout} project={project} />
  ));
  const neonLink = (
    <MenuItem
      className={cn(itemClass, "text-muted-foreground items-center justify-between text-sm", fullWidth && "gap-1.5 px-3")}
      label={NEON_LABS.neonLabel}
      render={<a href={NEON_LABS.neonUrl} {...externalProps} />}
    >
      {NEON_LABS.neonLabel}
      <ArrowUpRight aria-hidden="true" className="size-3" />
    </MenuItem>
  );

  return (
    // Not modal, so the page stays scrollable and moving away can close it.
    <Menu modal={false} onOpenChange={onOpenChange} open={open}>
      <MenuTrigger
        aria-label={`${NEON_LABS.name} projects`}
        className="group text-muted-foreground hover:text-foreground hover:bg-accent focus-visible:ring-ring/50 data-open:text-foreground inline-flex size-6 cursor-pointer items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2"
      >
        <ChevronDown aria-hidden="true" className="size-3.5 transition-transform group-data-open:rotate-180" strokeWidth={2.5} />
      </MenuTrigger>
      <MenuContent
        {...hoverProps}
        align="start"
        // The panel spans the whole nav; the popover hangs under the lockup.
        anchor={fullWidth ? ".site-nav" : anchor}
        className={cn(
          "isolate z-50 font-normal transition-all duration-150 outline-none data-ending-style:opacity-0 data-starting-style:opacity-0",
          fullWidth ? panelClass : popoverClass,
        )}
        // The panel is as wide as the header, so there's no room to shift.
        collisionPadding={fullWidth ? 0 : undefined}
        side="bottom"
        sideOffset={fullWidth ? 0 : 16}
      >
        {fullWidth ? (
          // The same side padding as the nav, so the panel lines up with it.
          // It scrolls inside itself, so the page fade below stays visible.
          <div className="flex max-h-(--available-height) flex-col gap-4 overflow-y-auto px-5 pt-5 pb-6 sm:flex-row sm:justify-between md:px-8">
            <MenuGroup className="-mx-3 flex flex-col">
              <MenuGroupLabel className="eyebrow px-3 pb-2">{NEON_LABS.name}</MenuGroupLabel>
              <div className="flex flex-col sm:flex-row sm:gap-4">{projects}</div>
            </MenuGroup>
            <div className="-mx-3 flex sm:items-end">{neonLink}</div>
          </div>
        ) : (
          <>
            <MenuGroup>
              <MenuGroupLabel className="eyebrow px-2 pt-1.5 pb-1">{NEON_LABS.name}</MenuGroupLabel>
              {projects}
            </MenuGroup>
            <MenuSeparator className="bg-border mx-1 my-1.5 h-px" />
            {neonLink}
          </>
        )}
      </MenuContent>
    </Menu>
  );
};
