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
];

export const skinsDemo = SKIN_DEMOS.map((d) =>
  toSpec(
    h(
      "Specimen",
      { tokens: d.tokens, font: d.font, backdrop: d.backdrop, backdropColors: d.backdropColors ?? null, presets: d.preset === "none" ? [] : [d.preset] },
      h("Stack", { gap: "lg", align: "center" }, h("Text", { text: d.preset, size: "xs", tone: "muted" }), ...body(d.preset)),
    ),
  ),
);
