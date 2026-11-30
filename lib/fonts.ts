import {
  Caveat,
  Fraunces,
  Geist,
  Geist_Mono,
  Nunito,
  Oswald,
  Permanent_Marker,
  Playfair_Display,
  Press_Start_2P,
  Roboto_Slab,
  Shrikhand,
  Silkscreen,
  Space_Grotesk,
  Special_Elite,
  Unbounded,
  VT323,
} from "next/font/google";

import type { FontId } from "@/lib/catalog/schema-parts";

/*
 * The font allowlist. Each specimen picks one by id; the frame sets
 * `--sp-font: var(--sp-font-<id>)`. Only the UI fonts are preloaded — the
 * rest download the first time a specimen uses them.
 * (next/font requires module-scope consts with literal options.)
 */
const uiSans = Geist({ subsets: ["latin"], variable: "--font-sans" });
const uiMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
const spSans = Geist({ subsets: ["latin"], variable: "--sp-font-sans" });
const spGeometric = Space_Grotesk({ subsets: ["latin"], variable: "--sp-font-geometric", display: "swap", preload: true });
const spPixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--sp-font-pixel", display: "swap", preload: true });
const spPixelBold = Press_Start_2P({ subsets: ["latin"], weight: "400", variable: "--sp-font-pixel-bold", display: "swap", preload: true });
const spTerminal = VT323({ subsets: ["latin"], weight: "400", variable: "--sp-font-terminal", display: "swap", preload: true });
const spMono = Geist_Mono({ subsets: ["latin"], variable: "--sp-font-mono", display: "swap", preload: true });
const spSerif = Playfair_Display({ subsets: ["latin"], variable: "--sp-font-serif", display: "swap", preload: true });
const spRounded = Nunito({ subsets: ["latin"], variable: "--sp-font-rounded", display: "swap", preload: true });
const spGroovy = Shrikhand({ subsets: ["latin"], weight: "400", variable: "--sp-font-groovy", display: "swap", preload: true });
const spHandwritten = Caveat({ subsets: ["latin"], variable: "--sp-font-handwritten", display: "swap", preload: true });
// Batch 2 isn't preloaded: each file downloads the first time a specimen uses it.
const spCondensed = Oswald({ subsets: ["latin"], variable: "--sp-font-condensed", display: "swap", preload: false });
const spSlab = Roboto_Slab({ subsets: ["latin"], variable: "--sp-font-slab", display: "swap", preload: false });
const spTypewriter = Special_Elite({ subsets: ["latin"], weight: "400", variable: "--sp-font-typewriter", display: "swap", preload: false });
const spWide = Unbounded({ subsets: ["latin"], variable: "--sp-font-wide", display: "swap", preload: false });
const spDisplaySerif = Fraunces({ subsets: ["latin"], variable: "--sp-font-display-serif", display: "swap", preload: false });
const spMarker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--sp-font-marker", display: "swap", preload: false });

const fonts: Record<FontId, { variable: string }> = {
  sans: spSans,
  geometric: spGeometric,
  pixel: spPixel,
  "pixel-bold": spPixelBold,
  terminal: spTerminal,
  mono: spMono,
  serif: spSerif,
  rounded: spRounded,
  groovy: spGroovy,
  handwritten: spHandwritten,
  condensed: spCondensed,
  slab: spSlab,
  typewriter: spTypewriter,
  wide: spWide,
  "display-serif": spDisplaySerif,
  marker: spMarker,
};

/** All font CSS variables, for the <html> element. */
export const fontVariables = [uiSans.variable, uiMono.variable, ...Object.values(fonts).map((f) => f.variable)].join(" ");

export { FONT_SCALE } from "@/lib/catalog/font-scale";
