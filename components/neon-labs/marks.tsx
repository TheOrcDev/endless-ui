import type { SVGProps } from "react";

import { BRAND_BLUE, LOGO_CELL, LOGO_CELLS, LOGO_VIEWBOX } from "@/lib/brand";
import { cn } from "@/lib/utils";

/** Neon's official mark, from ui.neon.com's neon-loader. It takes the text color. */
export const NeonMark = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 31.3 31.6" {...props}>
    <path
      d="M31.3,0v31.6l-12.2-10.6v10.6H0V0h31.3ZM3.8,27.7h11.4v-15.2l12.2,10.8V3.8H3.8s0,23.9,0,23.9Z"
      fill="currentColor"
    />
  </svg>
);

/**
 * The Copybook mark (copybook.dev): a prompt chevron drawn as the two pages
 * of an open book, with a Neon cursor. The chevron takes the text color.
 */
export const CopybookMark = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" {...props}>
    <path d="M0 0 14.5 6.5V17.5L0 24V17L13 12 0 7Z" fill="currentColor" />
    <rect className="fill-brand-neon" height="2.5" width="7" x="17" y="15" />
  </svg>
);

/**
 * The Endless UI mark (lib/brand.ts): columns of brand-blue cells fading out
 * like an endless feed. Its box is the ink (124:208, no padding), so size it
 * by height. Plain attributes, no classes, so the OG image can draw it too.
 */
export const EndlessUIMark = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" fill={BRAND_BLUE} viewBox={LOGO_VIEWBOX} {...props}>
    {LOGO_CELLS.map(({ opacity, x, y }) => (
      <rect fillOpacity={opacity < 1 ? opacity : undefined} height={LOGO_CELL} key={`${x}:${y}`} width={LOGO_CELL} x={x} y={y} />
    ))}
  </svg>
);

/** A neutral letter tile, for projects without a mark yet. */
export const LetterMark = ({
  className,
  letter,
}: {
  className?: string;
  letter: string;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "bg-muted text-foreground border-border flex items-center justify-center rounded-md border font-mono text-xs font-medium",
      className
    )}
  >
    {letter}
  </span>
);
