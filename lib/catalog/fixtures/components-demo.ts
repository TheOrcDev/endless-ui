import type { Spec } from "@json-render/core";

import { h, type Node, toSpec } from "./build";

/** Showcase trees per component batch, rendered under contrasting themes. */
const THEMES = {
  neutral: { tokens: { background: "#09090b", foreground: "#fafafa", primary: "#fafafa", primaryForeground: "#09090b", radius: 10 }, font: "sans", presets: [] as string[] },
  retro: {
    tokens: { background: "#1d2b53", foreground: "#fff1e8", primary: "#ffec27", primaryForeground: "#1d2b53", surface: "#29366f", border: "#fff1e8", accent: "#ff004d", borderWidth: 3 },
    font: "pixel",
    presets: ["pixel-border", "pixel-shadow"],
  },
};

const batch1: Node = h(
  "Stack",
  { gap: "lg", align: "center" },
  h("Label", { text: "Buttons" }),
  h(
    "Row",
    { gap: "sm", justify: "center" },
    h("Button", { label: "Primary" }),
    h("Button", { label: "Secondary", variant: "secondary" }),
    h("Button", { label: "Outline", variant: "outline" }),
    h("Button", { label: "Ghost", variant: "ghost" }),
    h("Button", { label: "Delete", icon: "trash", variant: "destructive" }),
    h("Button", { icon: "settings", variant: "outline" }),
    h("Button", { label: "Disabled", disabled: true }),
  ),
  h("Divider", { label: "groups" }),
  h(
    "Row",
    { gap: "md", justify: "center" },
    h("ButtonGroup", { attached: true }, h("Button", { label: "Day", variant: "outline" }), h("Button", { label: "Week" }), h("Button", { label: "Month", variant: "outline" })),
    h("ButtonGroup", {}, h("Button", { icon: "play", size: "sm" }), h("Button", { icon: "pause", size: "sm", variant: "outline" })),
  ),
  h("Divider", { label: "badges" }),
  h(
    "Row",
    { gap: "sm", justify: "center" },
    h("Badge", { label: "New", icon: "sparkles" }),
    h("Badge", { label: "Soft", variant: "soft" }),
    h("Badge", { label: "Outline", variant: "outline" }),
    h("Badge", { label: "Live", tone: "success" }),
    h("Badge", { label: "Beta", tone: "warning", variant: "soft" }),
    h("Badge", { label: "Error", tone: "danger", variant: "outline" }),
  ),
  h("Input", { placeholder: "Search components…", icon: "search" }),
);

function themed(tree: Node): Spec[] {
  return Object.values(THEMES).map((t) => toSpec(h("Specimen", { tokens: t.tokens, font: t.font, presets: t.presets }, tree)));
}

export const componentDemos = { batch1: themed(batch1) };
export { THEMES as COMPONENT_DEMO_THEMES, themed };
