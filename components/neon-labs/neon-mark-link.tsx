"use client";

import { Menu, MenuContent, MenuContextTrigger, MenuItem, MenuSeparator } from "@ui-sdk/react/menu";
import { ArrowUpRight, BookOpenText, Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { NEON_BRAND_URL, NeonLogo, neonLogoSvg } from "@/components/neon-labs/brand";
import { NeonMark } from "@/components/neon-labs/marks";
import { NEON_LABS } from "@/components/neon-labs/projects";

/** How long "Copied" shows before the menu closes. */
const CONFIRM_MS = 1200;

type CopyStatus = "copied" | "failed" | "idle";

const COPY_LABELS: Record<CopyStatus, string> = {
  copied: "Copied",
  failed: "Couldn't copy",
  idle: "Copy logo as SVG",
};

const itemClass = "data-highlighted:bg-accent flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm outline-none";

/**
 * The Neon mark, linking to neon.com. Right-clicking it (or Shift+F10)
 * opens a menu to copy Neon's logo as SVG or open the brand guidelines.
 */
export const NeonMarkLink = ({ anchor }: { anchor: HTMLElement | null }) => {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<CopyStatus>("idle");

  useEffect(() => {
    if (status === "idle") return;
    const timeout = setTimeout(() => setOpen(false), CONFIRM_MS);
    return () => clearTimeout(timeout);
  }, [status]);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setStatus("idle");
  };

  const copyLogo = async () => {
    const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    try {
      await navigator.clipboard.writeText(neonLogoSvg(theme));
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <Menu onOpenChange={onOpenChange} open={open}>
      <MenuContextTrigger
        render={
          <a
            aria-label="Neon"
            // Turns Neon's logo green on hover, and while its menu is open.
            className="text-foreground hover:text-neon-logo data-open:text-neon-logo focus-visible:ring-ring/50 rounded-sm transition-colors outline-none focus-visible:ring-2"
            href={NEON_LABS.neonUrl}
            rel="noopener noreferrer"
            target="_blank"
          />
        }
      >
        <NeonMark className="size-4.5" />
      </MenuContextTrigger>
      {/* Below the lockup, like the project menu, rather than at the pointer. */}
      <MenuContent
        align="start"
        anchor={anchor}
        className="bg-popover text-popover-foreground border-border isolate z-50 w-60 origin-(--transform-origin) rounded-lg border p-1.5 font-normal shadow-md transition-all duration-150 outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0"
        side="bottom"
        sideOffset={16}
      >
        <MenuItem
          className="data-highlighted:bg-accent flex cursor-pointer flex-col gap-2 rounded-md p-2 text-sm outline-none"
          closeOnSelect={false}
          label="Copy logo as SVG"
          onSelect={() => void copyLogo()}
        >
          <span className="bg-background border-border flex h-12 w-full items-center justify-center rounded-md border">
            <NeonLogo className="h-5 w-auto" />
          </span>
          <span className="flex items-center gap-2.5">
            {status === "copied" ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
            <span aria-live="polite">{COPY_LABELS[status]}</span>
          </span>
        </MenuItem>
        <MenuSeparator className="bg-border mx-1 my-1.5 h-px" />
        <MenuItem className={itemClass} label="Brand guidelines" render={<a href={NEON_BRAND_URL} rel="noopener noreferrer" target="_blank" />}>
          <BookOpenText aria-hidden="true" className="size-4" />
          <span className="flex-1">Brand guidelines</span>
          <ArrowUpRight aria-hidden="true" className="text-muted-foreground size-3" />
        </MenuItem>
      </MenuContent>
    </Menu>
  );
};
