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

const batch2: Node = h(
  "Row",
  { gap: "lg", justify: "center", align: "start" },
  h(
    "Stack",
    { gap: "md" },
    h("Label", { text: "Dropdown" }),
    h("Dropdown", { label: "Theme", options: ["System", "Light", "Dark", "Sepia"], value: "Dark", icon: "palette" }),
    h("Dropdown", { placeholder: "Disabled", options: ["A", "B"], disabled: true }),
    h("Label", { text: "Listbox" }),
    h("Listbox", { label: "View", value: "Grid", items: [{ label: "List", icon: "home" }, { label: "Grid", icon: "palette" }, { label: "Board", icon: "calendar" }] }),
    h("Label", { text: "Menu" }),
    h(
      "Menu",
      {
        trigger: "Workspace",
        title: "Workspace",
        items: [
          { label: "New file", icon: "plus", shortcut: "⌘N" },
          { label: "Search", icon: "search", shortcut: "⌘K" },
          { label: "Show grid", checked: true },
          { label: "Delete", icon: "trash", destructive: true, separatorBefore: true },
        ],
      },
    ),
  ),
  h(
    "Stack",
    { gap: "md" },
    h("Label", { text: "Toggles" }),
    h("Toggle", { label: "Wi-Fi", checked: true }),
    h("Toggle", { label: "Bluetooth" }),
    h("Toggle", { label: "Locked", checked: true, disabled: true }),
    h("Label", { text: "Checkboxes" }),
    h("Checkbox", { label: "Accept terms", checked: true }),
    h("Checkbox", { label: "Newsletter" }),
    h("Label", { text: "Radio" }),
    h("RadioGroup", { options: ["Easy", "Normal", "Hard"], value: "Normal" }),
    h("Label", { text: "Slider" }),
    h("Slider", { label: "Volume", value: 65, showValue: true }),
  ),
);

const batch3: Node = h(
  "Stack",
  { gap: "lg", align: "center" },
  h("Stepper", { steps: ["Cart", "Shipping", "Payment", "Done"], current: 2 }),
  h(
    "Row",
    { gap: "lg", justify: "center", align: "start" },
    h(
      "Stack",
      { gap: "md" },
      h("Tabs", { tabs: [{ label: "Account", content: "Change your display name and avatar." }, { label: "Security", content: "Passkeys and two-factor auth." }, { label: "Billing", content: "Invoices and plans." }], value: "Account" }),
      h("Tabs", { variant: "underline", tabs: [{ label: "Overview", content: "Underline variant." }, { label: "Activity", content: "Recent events." }] }),
      h("Accordion", { open: 0, items: [{ title: "Is it free?", content: "Yes — it's a demo." }, { title: "Can I copy it?", content: "Copy the prompt from any card." }, { title: "Does it end?", content: "Never." }] }),
    ),
    h(
      "Stack",
      { gap: "md", align: "center" },
      h("Progress", { value: 72, label: "Uploading", showValue: true }),
      h("Tooltip", { trigger: "Hover me", content: "Tooltips render in place" }),
      h("ToastPreview", { title: "Saved", description: "Your changes are live.", action: "Undo", tone: "success" }),
      h("ModalPreview", { title: "Delete project?", description: "This cannot be undone.", confirmLabel: "Delete", cancelLabel: "Cancel", destructive: true }),
    ),
  ),
);

const pickers: Node = h(
  "Row",
  { gap: "lg", justify: "center", align: "start" },
  h("Calendar", { month: 11, year: 2026, selected: 12, rangeEnd: 18 }),
  h("ColorPicker", { label: "Accent", swatches: ["#ef4444", "#f97316", "#eab308", "#22c55e", "#06b6d4", "#3b82f6", "#8b5cf6", "#ec4899", "#f5f5f4", "#a8a29e", "#57534e", "#1c1917"], value: "#3b82f6", showHue: true }),
  h(
    "Stack",
    { gap: "lg", align: "center" },
    h("OtpInput", { length: 6, value: "4207", label: "Verification code" }),
    h("Rating", { max: 5, value: 4, label: "Rate this specimen" }),
    h("Rating", { max: 5, value: 3, icon: "heart" }),
    h("SegmentedControl", { options: ["Day", "Week", "Month"], value: "Week" }),
  ),
);

const power: Node = h(
  "Stack",
  { gap: "lg", align: "center" },
  h(
    "Row",
    { gap: "lg", justify: "center", align: "start" },
    h("Combobox", { label: "Stack", multiple: true, options: ["Next.js", "Astro", "Remix", "SvelteKit", "Nuxt", "Qwik"], value: ["Next.js", "Astro"], placeholder: "Add a framework…" }),
    h("Combobox", { label: "Country", options: ["Iceland", "Japan", "Kenya", "Peru", "Portugal"], placeholder: "Search countries…" }),
  ),
  h(
    "Row",
    { gap: "lg", justify: "center", align: "start" },
    h("Command", {
      placeholder: "What do you need?",
      items: [
        { label: "New specimen", icon: "plus", shortcut: "⌘N", group: "Create" },
        { label: "Remix style", icon: "sparkles", shortcut: "⌘R", group: "Create" },
        { label: "Search styles", icon: "search", shortcut: "⌘K", group: "Find" },
        { label: "Settings", icon: "settings", group: "Find" },
      ],
    }),
    h(
      "Stack",
      { gap: "md" },
      h("NumberInput", { label: "Quantity", value: 3, min: 0, max: 99 }),
      h("DatePicker", { label: "Ship date", value: "2026-12-04" }),
      h("TimeInput", { label: "Pickup", value: "09:30" }),
    ),
  ),
  h(
    "Row",
    { gap: "lg", justify: "center", align: "start" },
    h("Tree", {
      label: "Project",
      items: [
        { label: "app", children: [{ label: "page.tsx" }, { label: "layout.tsx" }] },
        { label: "components", children: [{ label: "feed.tsx" }] },
        { label: "README.md" },
      ],
      expanded: ["app"],
    }),
    h(
      "Stack",
      { gap: "md" },
      h("Toolbar", {
        label: "Formatting",
        items: [
          { icon: "pencil", toggle: true, pressed: true },
          { icon: "star", toggle: true },
          { icon: "heart", toggle: true },
          { label: "Undo", separatorBefore: true },
          { label: "Redo" },
        ],
      }),
      h("TokenInput", { label: "Prompt", parts: [{ text: "Restyle " }, { token: "feed.tsx", kind: "file" }, { text: " like " }, { token: "ada", kind: "mention" }, { text: " asked" }] }),
      h("Pagination", { pageCount: 12, page: 5 }),
    ),
  ),
  h("Resizable", { panels: [{ label: "Files", size: 30 }, { label: "Editor" }, { label: "Preview", size: 25 }] }),
);

function themed(tree: Node): Spec[] {
  return Object.values(THEMES).map((t) => toSpec(h("Specimen", { tokens: t.tokens, font: t.font, presets: t.presets }, tree)));
}

export const componentDemos = { batch1: themed(batch1), batch2: themed(batch2), batch3: themed(batch3), pickers: themed(pickers), power: themed(power) };
export { THEMES as COMPONENT_DEMO_THEMES, themed };
