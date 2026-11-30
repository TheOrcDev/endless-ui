import type { PresetId, Tokens } from "../schema-parts";
import { h, toSpec } from "./build";

interface Demo {
  preset: PresetId | "none";
  tokens: Tokens;
  font: string;
  backdrop: string;
  backdropColors?: string[];
}

const body = (title: string) => [
  h(
    "Row",
    { gap: "md", justify: "center" },
    h("Button", { label: "Primary" }),
    h("Button", { label: "Outline", variant: "outline" }),
    h("Input", { placeholder: "Type here…" }),
  ),
  h("Card", { title, description: "A card surface with the same preset." }, h("Text", { text: "Presets restyle every surface in the specimen.", tone: "muted" })),
];

/** S2.3/S2.4: every preset on a button, an input and a card, with tokens that suit it. */
export const SKIN_DEMOS: Demo[] = [
  { preset: "none", tokens: { background: "#0a0a0a", foreground: "#fafafa", primary: "#fafafa", primaryForeground: "#0a0a0a" }, font: "sans", backdrop: "solid" },
  { preset: "glass", tokens: { background: "#1e1b4b", foreground: "#f5f3ff", primary: "#c4b5fd", primaryForeground: "#1e1b4b", radius: 16 }, font: "geometric", backdrop: "mesh", backdropColors: ["#7c3aed", "#db2777", "#0ea5e9"] },
  { preset: "pixel-border", tokens: { background: "#1d2b53", foreground: "#fff1e8", primary: "#ff004d", primaryForeground: "#fff1e8", surface: "#29366f", border: "#fff1e8", borderWidth: 4 }, font: "pixel", backdrop: "solid" },
  { preset: "pixel-shadow", tokens: { background: "#f4f4e8", foreground: "#1a1c2c", primary: "#38b764", primaryForeground: "#1a1c2c", surface: "#ffffff", border: "#1a1c2c", borderWidth: 3, radius: 0 }, font: "pixel", backdrop: "grid", backdropColors: ["#1a1c2c"] },
  { preset: "hard-offset-shadow", tokens: { background: "#fef08a", foreground: "#000000", primary: "#f472b6", primaryForeground: "#000000", surface: "#ffffff", radius: 6, borderWidth: 3 }, font: "geometric", backdrop: "solid" },
  { preset: "neumorphic", tokens: { background: "#e0e5ec", foreground: "#4a5568", primary: "#6c63ff", primaryForeground: "#ffffff", radius: 18, spacing: "airy" }, font: "rounded", backdrop: "solid" },
  // batch 2
  { preset: "crt-scanlines", tokens: { background: "#020a02", foreground: "#33ff66", primary: "#33ff66", primaryForeground: "#020a02", surface: "#041a06", border: "#33ff6699", radius: 2 }, font: "terminal", backdrop: "scanlines", backdropColors: ["#33ff66"] },
  { preset: "neon-glow", tokens: { background: "#0b0217", foreground: "#fde7ff", primary: "#ff2bd6", primaryForeground: "#0b0217", radius: 12 }, font: "geometric", backdrop: "starfield", backdropColors: ["#7c3aed", "#ff2bd6", "#ffffff"] },
  { preset: "bevel-3d", tokens: { background: "#008080", foreground: "#000000", primary: "#c0c0c0", primaryForeground: "#000000", surface: "#c0c0c0", border: "#000000", radius: 0 }, font: "sans", backdrop: "solid" },
  { preset: "paper", tokens: { background: "#efe6d2", foreground: "#3b2f20", primary: "#c2410c", primaryForeground: "#fff7ed", surface: "#fbf6ea", border: "#3b2f2033", radius: 6 }, font: "handwritten", backdrop: "noise", backdropColors: ["#d6c7a1"] },
  { preset: "chrome-gradient", tokens: { background: "#c7d2fe", foreground: "#111827", primary: "#e5e7eb", primaryForeground: "#111827", radius: 32 }, font: "rounded", backdrop: "gradient", backdropColors: ["#a5b4fc", "#f0abfc"] },
  { preset: "clay", tokens: { background: "#fde2e4", foreground: "#5b2333", primary: "#ff8fab", primaryForeground: "#5b2333", surface: "#fff0f3", radius: 24, spacing: "airy" }, font: "rounded", backdrop: "solid" },
  { preset: "noise", tokens: { background: "#1c1917", foreground: "#fafaf9", primary: "#f97316", primaryForeground: "#1c1917", surface: "#292524", radius: 8 }, font: "serif", backdrop: "noise", backdropColors: ["#f97316"] },
  { preset: "outline-only", tokens: { background: "#ffffff", foreground: "#0f172a", primary: "#2563eb", primaryForeground: "#ffffff", radius: 4 }, font: "mono", backdrop: "dots", backdropColors: ["#94a3b8"] },
  { preset: "inset", tokens: { background: "#18181b", foreground: "#e4e4e7", primary: "#a3e635", primaryForeground: "#18181b", surface: "#27272a", radius: 10 }, font: "geometric", backdrop: "solid" },  // batch 3 (also shows the new fonts, backdrops and type tokens)
  { preset: "gold-foil", tokens: { background: "#0b0b0d", foreground: "#f5ecd7", primary: "#d4af37", primaryForeground: "#1a1405", surface: "#16151a", border: "#d4af3766", radius: 2, textCase: "uppercase", tracking: "wide" }, font: "display-serif", backdrop: "sunburst", backdropColors: ["#d4af37"] },
  { preset: "gradient-border", tokens: { background: "#0a0a1a", foreground: "#eef2ff", primary: "#22d3ee", primaryForeground: "#0a0a1a", accent: "#e879f9", surface: "#12122a", radius: 14 }, font: "wide", backdrop: "aurora", backdropColors: ["#22d3ee", "#e879f9", "#4ade80"] },
  { preset: "sketch", tokens: { background: "#fbfaf5", foreground: "#1f2937", primary: "#2563eb", primaryForeground: "#ffffff", surface: "#ffffff", borderWidth: 2 }, font: "marker", backdrop: "topo", backdropColors: ["#94a3b8", "#93c5fd"] },
  { preset: "long-shadow", tokens: { background: "#fde68a", foreground: "#111827", primary: "#ef4444", primaryForeground: "#ffffff", surface: "#ffffff", border: "#111827", borderWidth: 2, radius: 6 }, font: "condensed", backdrop: "halftone", backdropColors: ["#ef4444"] },
  { preset: "emboss", tokens: { background: "#7c5a3a", foreground: "#fff7ed", primary: "#c08a4a", primaryForeground: "#1c1208", surface: "#8b6646", border: "#5a3e26", radius: 6 }, font: "slab", backdrop: "stripes", backdropColors: ["#5a3e26"] },
  { preset: "duotone", tokens: { background: "#fffdf7", foreground: "#1e1b4b", primary: "#ff48b0", primaryForeground: "#1e1b4b", accent: "#0078bf", surface: "#ffffff", borderStyle: "dashed", borderWidth: 2, radius: 4 }, font: "typewriter", backdrop: "checker", backdropColors: ["#0078bf"] },
];

/** Preset combinations (2–3 at once) to check they compose. */
export const COMBO_DEMOS: { presets: PresetId[]; tokens: Tokens; font: string; backdrop: string; backdropColors?: string[] }[] = [
  { presets: ["pixel-border", "pixel-shadow"], tokens: { background: "#5fcde4", foreground: "#222034", primary: "#fbf236", primaryForeground: "#222034", surface: "#ffffff", border: "#222034", borderWidth: 4 }, font: "pixel-bold", backdrop: "solid" },
  { presets: ["glass", "neon-glow"], tokens: { background: "#030712", foreground: "#ecfeff", primary: "#22d3ee", primaryForeground: "#030712", radius: 14 }, font: "geometric", backdrop: "mesh", backdropColors: ["#0891b2", "#7c3aed", "#22d3ee"] },
  { presets: ["crt-scanlines", "bevel-3d", "noise"], tokens: { background: "#2b1d0e", foreground: "#ffb000", primary: "#3a2a14", primaryForeground: "#ffb000", surface: "#3a2a14", radius: 0 }, font: "terminal", backdrop: "scanlines", backdropColors: ["#ffb000"] },
];

export const comboDemo = COMBO_DEMOS.map((d) =>
  toSpec(
    h(
      "Specimen",
      { tokens: d.tokens, font: d.font, backdrop: d.backdrop, backdropColors: d.backdropColors ?? null, presets: d.presets },
      h("Stack", { gap: "lg", align: "center" }, h("Text", { text: d.presets.join(" + "), size: "xs", tone: "muted" }), ...body(d.presets.join(" + "))),
    ),
  ),
);

export const skinsDemo = SKIN_DEMOS.map((d) =>
  toSpec(
    h(
      "Specimen",
      { tokens: d.tokens, font: d.font, backdrop: d.backdrop, backdropColors: d.backdropColors ?? null, presets: d.preset === "none" ? [] : [d.preset] },
      h("Stack", { gap: "lg", align: "center" }, h("Text", { text: d.preset, size: "xs", tone: "muted" }), ...body(d.preset)),
    ),
  ),
);
