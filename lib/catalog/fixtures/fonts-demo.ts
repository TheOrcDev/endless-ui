import { FONTS } from "../schema-parts";
import { h, toSpec } from "./build";

/** S2.2: one strip per allowlisted font. */
export const fontsDemo = toSpec(
  h(
    "Specimen",
    { tokens: { background: "#111113", foreground: "#ededed", primary: "#ededed", primaryForeground: "#111113", radius: 8 }, font: "sans", layout: "grid" },
    ...FONTS.map((f) =>
      h(
        "Card",
        { title: f },
        h("Specimen", { tokens: { background: "#111113", foreground: "#ededed", primary: "#a78bfa", primaryForeground: "#111113", radius: 8 }, font: f }, h("Stack", { gap: "sm", align: "center" }, h("Heading", { text: "Endless UI", level: 2 }), h("Button", { label: "Press start" }))),
      ),
    ),
  ),
);
