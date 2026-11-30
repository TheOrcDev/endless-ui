import { z } from "zod";

import {
  align,
  backdrop,
  font,
  gap,
  hex,
  icon,
  justify,
  label,
  longText,
  presets,
  skin,
  text,
  tokens,
} from "./schema-parts";

/**
 * Every component the model may use. Props are strict Zod schemas — the
 * validator rejects anything else. Optional props use `.nullish()`.
 */
export const defs = {
  // ---- Root ---------------------------------------------------------------
  Specimen: {
    props: z.object({
      tokens,
      font,
      backdrop: backdrop.nullish(),
      backdropColors: z.array(hex).max(3).nullish(),
      presets: presets.nullish(),
      layout: z.enum(["center", "row", "grid"]).nullish(),
    }),
    description:
      "REQUIRED ROOT of every specimen (exactly one, never nested). Sets the whole visual style: colour tokens, font, backdrop and default effect presets applied to every surface inside. Children are the showcased component variants.",
  },

  // ---- Layout & text ----------------------------------------------------
  Stack: {
    props: z.object({ gap: gap.nullish(), align: align.nullish() }),
    description: "Vertical stack of children.",
  },
  Row: {
    props: z.object({ gap: gap.nullish(), align: align.nullish(), justify: justify.nullish(), wrap: z.boolean().nullish() }),
    description: "Horizontal row of children (wraps by default).",
  },
  Heading: {
    props: z.object({ text, level: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullish() }),
    description: "A heading. Level 1 is largest.",
  },
  Text: {
    props: z.object({ text: longText, tone: z.enum(["default", "muted", "accent"]).nullish(), size: z.enum(["xs", "sm", "md"]).nullish() }),
    description: "A short paragraph or caption.",
  },
  Label: {
    props: z.object({ text: label }),
    description: "A small uppercase caption naming a variant or state, e.g. 'Hover' or 'Disabled'.",
  },
  Divider: {
    props: z.object({ label: label.nullish() }),
    description: "A horizontal rule, optionally with a centred label.",
  },
  Card: {
    props: z.object({ title: text.nullish(), description: longText.nullish(), skin }),
    description: "A surface container with optional title/description. Children render inside.",
  },

  // ---- Controls -----------------------------------------------------------
  Button: {
    props: z.object({
      label: label.nullish(),
      icon: icon.nullish(),
      iconPosition: z.enum(["start", "end"]).nullish(),
      iconOnly: z.boolean().nullish(),
      variant: z.enum(["primary", "secondary", "outline", "ghost", "destructive"]).nullish(),
      size: z.enum(["sm", "md", "lg"]).nullish(),
      disabled: z.boolean().nullish(),
      skin,
    }),
    description: "A clickable button with a label and optional icon. For a square icon-only button set iconOnly=true; the label is still required and becomes its accessible name.",
  },
  ButtonGroup: {
    props: z.object({ attached: z.boolean().nullish() }),
    description: "Groups Button children. attached=true joins them into one segmented bar.",
  },
  Badge: {
    props: z.object({
      label,
      icon: icon.nullish(),
      variant: z.enum(["solid", "soft", "outline"]).nullish(),
      tone: z.enum(["primary", "accent", "muted", "success", "warning", "danger"]).nullish(),
      skin,
    }),
    description: "A small status pill.",
  },
  Input: {
    props: z.object({
      placeholder: text.nullish(),
      label: label.nullish(),
      value: text.nullish(),
      icon: icon.nullish(),
      type: z.enum(["text", "email", "password", "search"]).nullish(),
      disabled: z.boolean().nullish(),
      skin,
    }),
    description: "A single-line text field with optional label, leading icon and initial value. Viewers can type into it.",
  },
  Dropdown: {
    props: z.object({
      label: label.nullish(),
      placeholder: text.nullish(),
      options: z.array(label).min(2).max(8),
      value: label.nullish(),
      icon: icon.nullish(),
      disabled: z.boolean().nullish(),
      skin,
    }),
    description: "A select/dropdown. Viewers can open it and pick an option. `value` must be one of `options` (pre-selected).",
  },
  Menu: {
    props: z.object({
      trigger: label.nullish(),
      triggerIcon: icon.nullish(),
      title: label.nullish(),
      items: z
        .array(
          z.object({
            label,
            icon: icon.nullish(),
            shortcut: z.string().max(8).nullish(),
            checked: z.boolean().nullish(),
            destructive: z.boolean().nullish(),
            separatorBefore: z.boolean().nullish(),
          }),
        )
        .min(2)
        .max(8),
      skin,
    }),
    description: "An action menu: a trigger button that opens a real popup menu (icons, shortcuts, checkable items, destructive item). Viewers click to open it.",
  },
  Listbox: {
    props: z.object({
      label: label.nullish(),
      items: z.array(z.object({ label, icon: icon.nullish(), shortcut: z.string().max(8).nullish() })).min(2).max(8),
      value: label.nullish(),
      multiple: z.boolean().nullish(),
      skin,
    }),
    description: "An always-visible selectable list (keyboard arrows + typeahead; Shift/Ctrl for multiple). Use it to show a menu/list in its OPEN state.",
  },
  Toggle: {
    props: z.object({ label: label.nullish(), checked: z.boolean().nullish(), disabled: z.boolean().nullish(), skin }),
    description: "An on/off switch. Viewers can flip it.",
  },
  Checkbox: {
    props: z.object({ label, checked: z.boolean().nullish(), disabled: z.boolean().nullish(), skin }),
    description: "A checkbox with a label. Viewers can tick it.",
  },
  RadioGroup: {
    props: z.object({
      label: label.nullish(),
      options: z.array(label).min(2).max(5),
      value: label.nullish(),
      orientation: z.enum(["vertical", "horizontal"]).nullish(),
      skin,
    }),
    description: "A group of radio buttons; `value` (one of `options`) is pre-selected. `label` names the group (screen readers).",
  },
  Slider: {
    props: z.object({ label: label.nullish(), value: z.number().min(0).max(100).nullish(), showValue: z.boolean().nullish(), skin }),
    description: "A 0–100 slider. Viewers can drag it.",
  },

  // ---- Display ------------------------------------------------------------
  Tabs: {
    props: z.object({
      tabs: z.array(z.object({ label, content: longText })).min(2).max(5),
      value: label.nullish(),
      variant: z.enum(["underline", "pill", "boxed"]).nullish(),
      skin,
    }),
    description: "Tabs with a short text panel each. Viewers can switch tabs. `value` is the initially active tab label.",
  },
  Accordion: {
    props: z.object({
      items: z.array(z.object({ title: text, content: longText })).min(2).max(5),
      open: z.number().int().min(0).max(4).nullish(),
      skin,
    }),
    description: "Collapsible sections; `open` is the 0-based index expanded initially. Viewers can expand/collapse.",
  },
  Progress: {
    props: z.object({ value: z.number().min(0).max(100), label: label.nullish(), showValue: z.boolean().nullish(), skin }),
    description: "A horizontal progress bar (0–100).",
  },
  Tooltip: {
    props: z.object({ trigger: label, content: text, side: z.enum(["top", "bottom"]).nullish(), skin }),
    description: "A real tooltip on a small trigger button; it appears on hover or keyboard focus.",
  },
  ToastPreview: {
    props: z.object({
      title: text,
      description: longText.nullish(),
      action: label.nullish(),
      icon: icon.nullish(),
      tone: z.enum(["default", "success", "danger"]).nullish(),
      skin,
    }),
    description: "A toast/notification card shown in place; its action (or a Show toast link) fires the same toast for real.",
  },
  ModalPreview: {
    props: z.object({
      title: text,
      description: longText.nullish(),
      confirmLabel: label,
      cancelLabel: label.nullish(),
      destructive: z.boolean().nullish(),
      skin,
    }),
    description: "A dialog box (static preview, rendered in place — not a real overlay).",
  },
  Stepper: {
    props: z.object({ steps: z.array(label).min(2).max(6), current: z.number().int().min(0).max(5), skin }),
    description: "A horizontal multi-step progress indicator; `current` is the 0-based active step.",
  },

  // ---- Pickers --------------------------------------------------------------
  Calendar: {
    props: z.object({
      month: z.number().int().min(1).max(12),
      year: z.number().int().min(1970).max(2100),
      selected: z.number().int().min(1).max(31).nullish(),
      rangeEnd: z.number().int().min(1).max(31).nullish(),
      weekStart: z.enum(["mon", "sun"]).nullish(),
      skin,
    }),
    description: "A month calendar date picker. `selected` (and optional `rangeEnd`) are days of that month. Viewers can pick days and change months.",
  },
  ColorPicker: {
    props: z.object({
      label: label.nullish(),
      swatches: z.array(hex).min(3).max(12),
      value: hex.nullish(),
      showHue: z.boolean().nullish(),
      skin,
    }),
    description: "A colour picker: swatch grid, optional hue slider and a live preview chip with the hex value.",
  },
  OtpInput: {
    props: z.object({ length: z.number().int().min(4).max(6), value: z.string().regex(/^[0-9]{0,6}$/).nullish(), label: label.nullish(), skin }),
    description: "A one-time-code input with one box per digit. Viewers can type digits.",
  },
  Rating: {
    props: z.object({ max: z.number().int().min(3).max(10), value: z.number().min(0).max(10), icon: z.enum(["star", "heart", "zap"]).nullish(), label: label.nullish(), skin }),
    description: "A star/heart rating control. Viewers can click to rate.",
  },
  SegmentedControl: {
    props: z.object({ label: label.nullish(), options: z.array(label).min(2).max(5), value: label.nullish(), skin }),
    description: "A segmented single-choice control (like iOS). Viewers can switch segments. `label` names the group (screen readers).",
  },

  // ---- UI SDK power components ------------------------------------------
  Combobox: {
    props: z.object({
      label: label.nullish(),
      placeholder: text.nullish(),
      options: z.array(label).min(2).max(10),
      value: z.array(label).max(5).nullish(),
      multiple: z.boolean().nullish(),
      skin,
    }),
    description: "A searchable combobox. With multiple=true it shows removable chips for each `value`. Viewers can type to filter and pick.",
  },
  Command: {
    props: z.object({
      placeholder: text.nullish(),
      items: z.array(z.object({ label, icon: icon.nullish(), shortcut: z.string().max(8).nullish(), group: label.nullish() })).min(2).max(8),
      skin,
    }),
    description: "An inline command palette (search field + filtered, grouped, keyboard-navigable commands with shortcuts).",
  },
  NumberInput: {
    props: z.object({
      label: label.nullish(),
      value: z.number().min(-9999).max(9999).nullish(),
      min: z.number().min(-9999).max(9999).nullish(),
      max: z.number().min(-9999).max(9999).nullish(),
      step: z.number().min(0.01).max(1000).nullish(),
      unit: z.string().max(8).nullish(),
      skin,
    }),
    description: "A numeric stepper with − / + buttons; arrow keys, Shift for big steps, and drag-to-scrub on the label.",
  },
  TokenInput: {
    props: z.object({
      label: label.nullish(),
      parts: z.array(z.union([z.object({ text: z.string().min(1).max(60) }), z.object({ token: label, kind: z.enum(["file", "mention"]) })])).min(1).max(8),
      skin,
    }),
    description: "A rich prompt editor mixing text with atomic tokens (files, @mentions). Viewers can type and delete tokens.",
  },
  Tree: {
    props: z.object({
      label: label.nullish(),
      items: z.array(z.object({ label, icon: icon.nullish(), children: z.array(z.object({ label, icon: icon.nullish() })).max(6).nullish() })).min(1).max(6),
      expanded: z.array(label).max(6).nullish(),
      skin,
    }),
    description: "A file/folder tree with expandable branches and keyboard navigation. `expanded` lists branch labels open initially.",
  },
  Toolbar: {
    props: z.object({
      label: label.nullish(),
      items: z
        .array(z.object({ label: label.nullish(), icon: icon.nullish(), toggle: z.boolean().nullish(), pressed: z.boolean().nullish(), separatorBefore: z.boolean().nullish() }))
        .min(2)
        .max(10),
      skin,
    }),
    description: "A toolbar of icon/text buttons, some toggleable (toggle=true, pressed=initial state), with separators; one Tab stop, arrow keys move.",
  },
  DatePicker: {
    props: z.object({ label: label.nullish(), value: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(), skin }),
    description: "A typeable date field with a calendar popup. `value` is an ISO date like 2026-07-04.",
  },
  TimeInput: {
    props: z.object({ label: label.nullish(), value: z.string().regex(/^\d{2}:\d{2}$/).nullish(), hourCycle: z.union([z.literal(12), z.literal(24)]).nullish(), skin }),
    description: "A segmented time field (type or arrow each part). `value` like 09:30.",
  },
  Pagination: {
    props: z.object({ pageCount: z.number().int().min(2).max(50), page: z.number().int().min(1).max(50).nullish(), skin }),
    description: "Page navigation with previous/next, page numbers and ellipses.",
  },
  Resizable: {
    props: z.object({
      panels: z.array(z.object({ label, size: z.number().min(10).max(90).nullish() })).min(2).max(3),
      orientation: z.enum(["horizontal", "vertical"]).nullish(),
      skin,
    }),
    description: "Panels separated by draggable handles (pointer or arrow keys) — like an editor layout.",
  },
} as const;

export type Defs = typeof defs;
export type PropsOf<K extends keyof Defs> = z.infer<Defs[K]["props"]>;
