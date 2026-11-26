import { h, toSpec } from "./build";

/** S2.1: the same tree under three token sets — proves tokens alone change the look. */
const tree = (title: string) =>
  h(
    "Card",
    { title, description: "Same elements, different tokens." },
    h("Text", { text: "Tokens become CSS variables on the specimen frame.", tone: "muted" }),
    h("Row", { gap: "sm" }, h("Button", { label: "Primary" }), h("Button", { label: "Secondary", variant: "secondary" }), h("Button", { label: "Ghost", variant: "ghost" })),
  );

export const tokensDemo = [
  toSpec(
    h(
      "Specimen",
      { tokens: { background: "#09090b", foreground: "#fafafa", primary: "#fafafa", primaryForeground: "#09090b", radius: 10 }, font: "sans" },
      tree("Neutral dark"),
    ),
  ),
  toSpec(
    h(
      "Specimen",
      {
        tokens: { background: "#fff7ed", foreground: "#431407", primary: "#ea580c", primaryForeground: "#fff7ed", surface: "#ffedd5", border: "#fdba74", radius: 22, borderWidth: 2, spacing: "airy" },
        font: "sans",
        backdrop: "dots",
        backdropColors: ["#fb923c"],
      },
      tree("Warm & round"),
    ),
  ),
  toSpec(
    h(
      "Specimen",
      {
        tokens: { background: "#020617", foreground: "#e2e8f0", primary: "#22d3ee", primaryForeground: "#020617", surface: "#0f172a", border: "#22d3ee66", radius: 0, borderWidth: 1, spacing: "tight" },
        font: "mono",
        backdrop: "grid",
        backdropColors: ["#22d3ee"],
      },
      tree("Sharp & technical"),
    ),
  ),
];
