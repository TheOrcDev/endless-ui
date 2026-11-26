import type { Spec } from "@json-render/core";

/**
 * Which UI SDK component powers each catalog type (layout/text primitives and
 * our own visual-only pieces aren't listed). Slugs match ui-sdk.dev docs.
 */
export const UI_SDK_COMPONENTS: Record<string, { name: string; slug: string }[]> = {
  Button: [{ name: "Button", slug: "button" }],
  ButtonGroup: [{ name: "Button", slug: "button" }],
  Input: [{ name: "Input", slug: "input" }, { name: "Field", slug: "field" }],
  Dropdown: [{ name: "Select", slug: "select" }],
  Menu: [{ name: "Menu", slug: "menu" }],
  Listbox: [{ name: "Listbox", slug: "listbox" }],
  Toggle: [{ name: "Switch", slug: "switch" }],
  Checkbox: [{ name: "Checkbox", slug: "checkbox" }],
  RadioGroup: [{ name: "Radio", slug: "radio" }],
  Slider: [{ name: "Slider", slug: "slider" }],
  Tabs: [{ name: "Tabs", slug: "tabs" }],
  Accordion: [{ name: "Accordion", slug: "accordion" }],
  Progress: [{ name: "Progress", slug: "progress" }],
  Tooltip: [{ name: "Tooltip", slug: "tooltip" }],
  ModalPreview: [{ name: "Alert Dialog", slug: "alert-dialog" }],
  ToastPreview: [{ name: "Toast", slug: "toast" }],
  Divider: [{ name: "Separator", slug: "separator" }],
  Calendar: [{ name: "Calendar", slug: "calendar" }],
  ColorPicker: [{ name: "Color Picker", slug: "color-picker" }],
  OtpInput: [{ name: "OTP Input", slug: "otp-input" }],
  Rating: [{ name: "Rating", slug: "rating" }],
  SegmentedControl: [{ name: "Segmented Control", slug: "segmented-control" }],
  Combobox: [{ name: "Combobox", slug: "combobox" }],
  Command: [{ name: "Command", slug: "command" }],
  NumberInput: [{ name: "Number Input", slug: "number-input" }],
  TokenInput: [{ name: "Token Input", slug: "token-input" }],
  Tree: [{ name: "Tree", slug: "tree" }],
  Toolbar: [{ name: "Toolbar", slug: "toolbar" }, { name: "Toggle", slug: "toggle" }],
  DatePicker: [{ name: "Date Picker", slug: "date-picker" }],
  TimeInput: [{ name: "Time Input", slug: "time-input" }],
  Pagination: [{ name: "Pagination", slug: "pagination" }],
  Resizable: [{ name: "Resizable", slug: "resizable" }],
};

export const uiSdkDocsUrl = (slug: string) => `https://ui-sdk.dev/docs/react/components/${slug}`;

/** UI SDK components used by a spec, in first-use order, de-duplicated. */
export function uiSdkComponentsIn(spec: Spec | null | undefined) {
  if (!spec?.elements) return [];
  const seen = new Map<string, { name: string; slug: string }>();
  for (const el of Object.values(spec.elements)) for (const c of UI_SDK_COMPONENTS[el.type] ?? []) if (!seen.has(c.slug)) seen.set(c.slug, c);
  return [...seen.values()];
}

/** The text behind "Copy prompt": the brief plus the exact UI SDK pieces to use. */
export function copyPromptFor(prompt: string, spec: Spec | null | undefined) {
  const names = uiSdkComponentsIn(spec).map((c) => c.name);
  return names.length ? `${prompt.trim()} Build it with ui-sdk (@ui-sdk/react): ${names.join(", ")}.` : prompt.trim();
}
