import {
  Caveat,
  Geist,
  Geist_Mono,
  Nunito,
  Playfair_Display,
  Press_Start_2P,
  Shrikhand,
  Silkscreen,
  Space_Grotesk,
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
const spGeometric = Space_Grotesk({ subsets: ["latin"], variable: "--sp-font-geometric", display: "swap", preload: false });
const spPixel = Silkscreen({ subsets: ["latin"], weight: ["400", "700"], variable: "--sp-font-pixel", display: "swap", preload: false });
const spPixelBold = Press_Start_2P({ subsets: ["latin"], weight: "400", variable: "--sp-font-pixel-bold", display: "swap", preload: false });
const spTerminal = VT323({ subsets: ["latin"], weight: "400", variable: "--sp-font-terminal", display: "swap", preload: false });
const spMono = Geist_Mono({ subsets: ["latin"], variable: "--sp-font-mono", display: "swap", preload: false });
const spSerif = Playfair_Display({ subsets: ["latin"], variable: "--sp-font-serif", display: "swap", preload: false });
const spRounded = Nunito({ subsets: ["latin"], variable: "--sp-font-rounded", display: "swap", preload: false });
const spGroovy = Shrikhand({ subsets: ["latin"], weight: "400", variable: "--sp-font-groovy", display: "swap", preload: false });
const spHandwritten = Caveat({ subsets: ["latin"], variable: "--sp-font-handwritten", display: "swap", preload: false });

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
};

/** All font CSS variables, for the <html> element. */
export const fontVariables = [uiSans.variable, uiMono.variable, ...Object.values(fonts).map((f) => f.variable)].join(" ");

/** Per-font size tweaks: pixel and terminal faces read small or large at the same px size. */
export const FONT_SCALE: Record<FontId, number> = {
  sans: 1,
  geometric: 1,
  pixel: 0.95,
  "pixel-bold": 0.72,
  terminal: 1.3,
  mono: 0.95,
  serif: 1.05,
  rounded: 1,
  groovy: 1.05,
  handwritten: 1.35,
};
