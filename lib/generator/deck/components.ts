export interface ComponentEntry {
  id: string;
  name: string;
  /** Catalog component types the specimen should centre on. */
  focus: string[];
  /** What a good specimen of this component shows. */
  brief: string;
}

export const COMPONENTS: ComponentEntry[] = [
  { id: "button", name: "Buttons", focus: ["Button"], brief: "Primary, secondary, outline/ghost, icon-only and disabled buttons; optionally sizes." },
  { id: "button-group", name: "Button group", focus: ["ButtonGroup", "Button"], brief: "An attached segmented button group and a loose toolbar of icon buttons." },
  { id: "dropdown", name: "Dropdown", focus: ["Dropdown", "Menu", "Listbox"], brief: "A select, one with icon/label, a disabled one, an always-open Listbox showing the open state, and an action Menu with icons/shortcuts." },
  { id: "toggle", name: "Toggle switch", focus: ["Toggle"], brief: "Several labelled switches: on, off and disabled, e.g. inside a settings card." },
  { id: "checkbox", name: "Checkbox & radio", focus: ["Checkbox", "RadioGroup"], brief: "Checked/unchecked checkboxes and a radio group with one selected option." },
  { id: "slider", name: "Slider", focus: ["Slider"], brief: "Two or three labelled sliders at different values with visible numbers." },
  { id: "input", name: "Text input", focus: ["Input", "Button"], brief: "Empty, filled, with-icon and disabled inputs, optionally a submit button (a small form)." },
  { id: "tabs", name: "Tabs", focus: ["Tabs"], brief: "A tab bar with 3–4 tabs and content; optionally a second variant (underline vs pill)." },
  { id: "accordion", name: "Accordion", focus: ["Accordion"], brief: "An FAQ-style accordion with one item open." },
  { id: "progress", name: "Progress & stepper", focus: ["Progress", "Stepper"], brief: "A multi-step stepper and a couple of progress bars at different values." },
  { id: "badge", name: "Badges", focus: ["Badge"], brief: "A row of badges: solid, soft and outline variants across several tones, some with icons." },
  { id: "toast", name: "Toast", focus: ["ToastPreview"], brief: "Two or three toast notifications: success, info and error, one with an action." },
  { id: "modal", name: "Dialog", focus: ["ModalPreview"], brief: "A confirmation dialog preview, optionally a destructive variant." },
  { id: "tooltip", name: "Tooltip", focus: ["Tooltip"], brief: "Two or three real tooltips (top and bottom) on small triggers inside a compact toolbar or card; they open on hover/focus." },
  { id: "calendar", name: "Date picker", focus: ["Calendar"], brief: "A month calendar with a selected date or a selected range, plus a confirm action." },
  { id: "color-picker", name: "Colour picker", focus: ["ColorPicker"], brief: "A colour picker with on-palette swatches, optional hue slider, and an apply action." },
  { id: "otp", name: "OTP input", focus: ["OtpInput"], brief: "A verification-code entry with some digits filled, a helper text and a verify button." },
  { id: "rating", name: "Rating & segmented", focus: ["Rating", "SegmentedControl"], brief: "A rating control and a segmented control inside a small review card." },
  // UI SDK power components
  { id: "combobox", name: "Combobox", focus: ["Combobox"], brief: "A multi-select combobox with chips (2–3 preselected) and a single searchable combobox." },
  { id: "command", name: "Command palette", focus: ["Command"], brief: "An inline command palette with 2 groups, icons and keyboard shortcuts." },
  { id: "number-input", name: "Number input", focus: ["NumberInput"], brief: "Two or three numeric steppers (quantity, price with unit, percentage) in a small form." },
  { id: "token-input", name: "Prompt editor", focus: ["TokenInput"], brief: "A prompt box mixing text with file tokens and @mentions, plus a send button." },
  { id: "tree", name: "Tree", focus: ["Tree"], brief: "A project file tree with 2–3 folders (one expanded) and loose files." },
  { id: "toolbar", name: "Toolbar", focus: ["Toolbar"], brief: "A formatting toolbar: toggleable icon buttons (one pressed), a separator, then text actions." },
  { id: "date-picker", name: "Date & time fields", focus: ["DatePicker", "TimeInput"], brief: "A booking form with a date picker field and one or two time fields." },
  { id: "pagination", name: "Pagination", focus: ["Pagination"], brief: "One or two paginations (a short and a long one with ellipses) under a tiny list or caption." },
  { id: "resizable", name: "Resizable panels", focus: ["Resizable"], brief: "An editor-style layout of 2–3 resizable panels with labelled regions." },
];

export const COMPONENT_BY_ID = new Map(COMPONENTS.map((c) => [c.id, c]));
