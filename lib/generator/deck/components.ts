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
  { id: "dropdown", name: "Dropdown", focus: ["Dropdown", "Menu"], brief: "A closed select, one with icon/label, a disabled one, and the open menu (Menu) with icons/shortcuts." },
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
  { id: "tooltip", name: "Tooltip", focus: ["Tooltip"], brief: "Two or three tooltips shown open above/below their triggers." },
  { id: "calendar", name: "Date picker", focus: ["Calendar"], brief: "A month calendar with a selected date or a selected range, plus a confirm action." },
  { id: "color-picker", name: "Colour picker", focus: ["ColorPicker"], brief: "A colour picker with on-palette swatches, optional hue slider, and an apply action." },
  { id: "otp", name: "OTP input", focus: ["OtpInput"], brief: "A verification-code entry with some digits filled, a helper text and a verify button." },
  { id: "rating", name: "Rating & segmented", focus: ["Rating", "SegmentedControl"], brief: "A rating control and a segmented control inside a small review card." },
];

export const COMPONENT_BY_ID = new Map(COMPONENTS.map((c) => [c.id, c]));
