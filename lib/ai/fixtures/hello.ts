import type { Spec } from "@json-render/core";

export const helloSpec: Spec = {
  root: "card",
  elements: {
    card: {
      type: "Card",
      props: { title: "Endless UI", description: "Streamed patch by patch." },
      children: ["text", "primary", "secondary"],
    },
    text: { type: "Text", props: { text: "This card was compiled from JSONL patches.", tone: "muted" }, children: [] },
    primary: { type: "Button", props: { label: "Primary", variant: "primary" }, children: [] },
    secondary: { type: "Button", props: { label: "Outline", variant: "outline" }, children: [] },
  },
};
