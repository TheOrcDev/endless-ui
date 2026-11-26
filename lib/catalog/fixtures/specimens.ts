import type { Spec } from "@json-render/core";

import { h, toSpec, withScript } from "./build";

export interface FixtureSpecimen {
  component: string;
  style: string;
  styleLabel: string;
  prompt: string;
  spec: Spec;
}

/*
 * Hand-written specimens — the S2.8 quality gate (each must read as its style
 * with no AI involved) and the replay model's material until real model
 * access exists. Shape matches what the generator asks the model for: one
 * component type, 2–4 variants/states, one strong style.
 */
export const FIXTURE_SPECIMENS: FixtureSpecimen[] = [
  {
    component: "dropdown",
    style: "shadcn-minimal",
    styleLabel: "shadcn minimal",
    prompt: "A dropdown/select specimen built with ui-sdk in a clean shadcn-like style: neutral greys, 10px radius, Geist sans. Show a default select, one with icon, a disabled one, an always-open listbox and an account menu with shortcuts.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#09090b", foreground: "#fafafa", primary: "#fafafa", primaryForeground: "#09090b", radius: 10 }, font: "sans", backdrop: "dots", backdropColors: ["#27272a"] },
        h(
          "Row",
          { gap: "lg", align: "start", justify: "center" },
          h(
            "Stack",
            { gap: "md" },
            h("Label", { text: "Default" }),
            h("Dropdown", { placeholder: "Select a framework", options: ["Next.js", "Remix", "Astro", "SvelteKit"] }),
            h("Label", { text: "With icon" }),
            h("Dropdown", { label: "Theme", icon: "sun", options: ["Light", "Dark", "System"], value: "System" }),
            h("Label", { text: "Disabled" }),
            h("Dropdown", { placeholder: "Unavailable", options: ["A", "B"], disabled: true }),
          ),
          h(
            "Stack",
            { gap: "md" },
            h("Label", { text: "Open (listbox)" }),
            h("Listbox", {
              label: "Account actions",
              value: "Settings",
              items: [
                { label: "Profile", icon: "user", shortcut: "⇧⌘P" },
                { label: "Settings", icon: "settings", shortcut: "⌘," },
                { label: "Notifications", icon: "bell" },
              ],
            }),
            h("Label", { text: "Menu" }),
            h("Menu", {
              trigger: "My Account",
              triggerIcon: "user",
              title: "My Account",
              items: [
                { label: "Profile", icon: "user", shortcut: "⇧⌘P" },
                { label: "Settings", icon: "settings", shortcut: "⌘," },
                { label: "Compact mode", checked: true },
                { label: "Log out", icon: "arrow-right", destructive: true, separatorBefore: true },
              ],
            }),
          ),
        ),
      ),
    ),
      [{ ref: "Select a framework", action: "setOpen", args: [true] }, { ref: "Select a framework", action: "setValue", args: ["Astro"] }, { ref: "Theme", action: "setValue", args: ["Dark"] }, { ref: "Account actions", action: "setValue", args: ["Notifications"] }],
    ),
  },
  {
    component: "toggle",
    style: "glassmorphism",
    styleLabel: "Glassmorphism",
    prompt: "Toggle switches in glassmorphism: frosted translucent cards over a vivid violet/pink/cyan mesh gradient, soft white hairlines, rounded geometric type. Show on, off and disabled inside a settings card.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#1e1b4b", foreground: "#f5f3ff", primary: "#c4b5fd", primaryForeground: "#1e1b4b", radius: 18 }, font: "geometric", backdrop: "mesh", backdropColors: ["#7c3aed", "#db2777", "#06b6d4"], presets: ["glass"] },
        h(
          "Card",
          { title: "Control Center", description: "Frosted toggles over a living gradient." },
          h(
            "Stack",
            { gap: "md" },
            h("Toggle", { label: "Wi-Fi", checked: true }),
            h("Toggle", { label: "Bluetooth", checked: true }),
            h("Toggle", { label: "AirDrop" }),
            h("Divider", {}),
            h("Toggle", { label: "Low power (managed)", checked: true, disabled: true }),
          ),
        ),
      ),
    ),
      [{ ref: "Wi-Fi", action: "setChecked", args: [false] }, { ref: "AirDrop", action: "setChecked", args: [true] }, { ref: "Bluetooth", action: "setChecked", args: [false] }],
    ),
  },
  {
    component: "button",
    style: "8-bit",
    styleLabel: "8-bit arcade",
    prompt: "Buttons in an 8-bit arcade style: PICO-8 palette, pixel font, notched pixel borders and stepped shadows. Show primary, secondary, icon-only and disabled, plus a game-menu button stack.",
    spec: toSpec(
      h(
        "Specimen",
        {
          tokens: { background: "#1d2b53", foreground: "#fff1e8", primary: "#ff004d", primaryForeground: "#fff1e8", surface: "#29366f", border: "#000000", accent: "#ffec27", accentForeground: "#1d2b53", borderWidth: 4 },
          font: "pixel-bold",
          backdrop: "starfield",
          backdropColors: ["#7e2553", "#ff77a8", "#fff1e8"],
          presets: ["pixel-border", "pixel-shadow"],
        },
        h(
          "Stack",
          { gap: "lg", align: "center" },
          h("Heading", { text: "PLAYER 1", level: 2 }),
          h(
            "Stack",
            { gap: "md", align: "stretch" },
            h("Button", { label: "Start game", icon: "play", size: "lg" }),
            h("Button", { label: "Options", variant: "secondary", icon: "settings" }),
            h("Button", { label: "High scores", variant: "outline", icon: "star" }),
          ),
          h(
            "Row",
            { gap: "md", justify: "center" },
            h("Button", { icon: "heart", skin: { tone: "accent" } }),
            h("Button", { icon: "zap", variant: "secondary" }),
            h("Button", { label: "Locked", disabled: true, icon: "lock" }),
          ),
          h("Text", { text: "INSERT COIN", size: "xs", tone: "accent" }),
        ),
      ),
    ),
  },
  {
    component: "calendar",
    style: "retro-70s",
    styleLabel: "Retro 70s",
    prompt: "A date-range calendar in a groovy 1970s style: burnt orange, mustard and brown on cream, chunky rounded corners, a Shrikhand-style display font. Show a selected range and a 'Book it' action.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        {
          tokens: { background: "#f6e7c8", foreground: "#4a2511", primary: "#d9480f", primaryForeground: "#fff4e0", surface: "#fdf3dc", accent: "#e8a317", border: "#4a2511", radius: 22, borderWidth: 3 },
          font: "groovy",
          backdrop: "gradient",
          backdropColors: ["#f2b134", "#d9480f"],
        },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("Heading", { text: "Far Out Getaway", level: 2 }),
          h("Calendar", { month: 7, year: 1976, selected: 9, rangeEnd: 15, weekStart: "sun" }),
          h("Row", { gap: "sm", justify: "center" }, h("Badge", { label: "7 nights", tone: "accent" }), h("Button", { label: "Book it", icon: "sparkles" })),
        ),
      ),
    ),
      [{ ref: "Calendar", action: "next" }, { ref: "Calendar", action: "previous" }, { ref: "Calendar", action: "setValue", args: [["1976-07-04", "1976-07-10"]] }],
    ),
  },
  {
    component: "input",
    style: "neo-brutalism",
    styleLabel: "Neo-brutalism",
    prompt: "Text inputs in neo-brutalism: loud yellow background, thick black outlines, hard offset black shadows, geometric bold type. Show default, filled, with icon, and disabled, plus a submit button.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#fde047", foreground: "#000000", primary: "#f472b6", primaryForeground: "#000000", surface: "#ffffff", radius: 4, borderWidth: 3, spacing: "airy" }, font: "geometric", presets: ["hard-offset-shadow"] },
        h(
          "Card",
          { title: "JOIN THE CLUB", description: "No spam. Only loud emails." },
          h(
            "Stack",
            { gap: "md" },
            h("Input", { label: "Name", placeholder: "Ada Lovelace" }),
            h("Input", { label: "Email", type: "email", value: "ada@analytical.engine", icon: "mail" }),
            h("Input", { label: "Invite code", placeholder: "Locked for now", disabled: true }),
            h("Button", { label: "Sign me up", icon: "arrow-right", iconPosition: "end", size: "lg" }),
          ),
        ),
      ),
    ),
      [{ ref: "Name", action: "setValue", args: ["Grace Hopper"] }, { ref: "Email", action: "setValue", args: ["grace@compiler.navy"] }],
    ),
  },
  {
    component: "tabs",
    style: "terminal-crt",
    styleLabel: "Terminal CRT",
    prompt: "Tabs in a green-phosphor terminal style: black screen, scanlines, glowing VT323 text, square corners. Show a tab bar with system panels and a progress readout.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        {
          tokens: { background: "#010a01", foreground: "#33ff66", primary: "#33ff66", primaryForeground: "#010a01", surface: "#031a06", border: "#33ff6680", mutedForeground: "#1fae45", radius: 0 },
          font: "terminal",
          backdrop: "scanlines",
          backdropColors: ["#33ff66"],
          presets: ["crt-scanlines"],
        },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("Text", { text: "> sysmon --watch", tone: "muted" }),
          h("Tabs", {
            variant: "boxed",
            value: "CPU",
            tabs: [
              { label: "CPU", content: "8 cores online. Load avg 0.42 0.38 0.31." },
              { label: "MEM", content: "12.4G / 32G used. No swap pressure." },
              { label: "NET", content: "eth0 up. 1.2 Gb/s rx, 340 Mb/s tx." },
            ],
          }),
          h("Progress", { value: 64, label: "DISK /dev/sda1", showValue: true }),
        ),
      ),
    ),
      [{ ref: "MEM", action: "setValue", args: ["MEM"] }, { ref: "NET", action: "setValue", args: ["NET"] }, { ref: "CPU", action: "setValue", args: ["CPU"] }],
    ),
  },
  {
    component: "slider",
    style: "neumorphism",
    styleLabel: "Neumorphism",
    prompt: "Sliders and toggles in soft neumorphism: one pale grey-blue surface, extruded light/dark shadows, rounded Nunito type, a single indigo accent. Show volume, brightness and a toggle.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#e0e5ec", foreground: "#4a5568", primary: "#6366f1", primaryForeground: "#ffffff", radius: 20, spacing: "airy" }, font: "rounded", presets: ["neumorphic"] },
        h(
          "Card",
          { title: "Living room" },
          h(
            "Stack",
            { gap: "lg" },
            h("Slider", { label: "Volume", value: 62, showValue: true }),
            h("Slider", { label: "Brightness", value: 35, showValue: true }),
            h("Toggle", { label: "Night mode", checked: true }),
          ),
        ),
      ),
    ),
      [{ ref: "Volume", action: "setValue", args: [85] }, { ref: "Brightness", action: "setValue", args: [70] }, { ref: "Night mode", action: "setChecked", args: [false] }],
    ),
  },
  {
    component: "button-group",
    style: "win95-bevel",
    styleLabel: "Windows 95 bevel",
    prompt: "A classic desktop dialog in a mid-90s bevelled style: teal desktop, silver raised surfaces, black/white bevel edges, square corners. Show a dialog with checkboxes, a segmented toolbar and OK/Cancel.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#008080", foreground: "#000000", primary: "#c0c0c0", primaryForeground: "#000000", surface: "#c0c0c0", muted: "#c0c0c0", border: "#000000", radius: 0, spacing: "tight" }, font: "sans", presets: ["bevel-3d"] },
        h(
          "ModalPreview",
          { title: "Display Properties", description: "Apply the new wallpaper to all desktops?", confirmLabel: "OK", cancelLabel: "Cancel" },
        ),
        h(
          "Row",
          { gap: "md", justify: "center" },
          h("ButtonGroup", { attached: true }, h("Button", { icon: "home" }), h("Button", { icon: "search" }), h("Button", { icon: "settings" })),
          h("Checkbox", { label: "Show icons", checked: true }),
          h("Checkbox", { label: "Screen saver" }),
        ),
      ),
    ),
      [{ ref: "Show icons", action: "setChecked", args: [false] }, { ref: "Screen saver", action: "setChecked", args: [true] }],
    ),
  },
  {
    component: "color-picker",
    style: "y2k-chrome",
    styleLabel: "Y2K chrome",
    prompt: "A colour picker in Y2K chrome: iridescent lavender-to-pink gradient, metallic chrome surfaces, pill shapes, bubbly rounded type. Include swatches, a hue slider and a chrome 'Apply' button.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#c7d2fe", foreground: "#1e1b4b", primary: "#e5e7eb", primaryForeground: "#111827", radius: 28 }, font: "rounded", backdrop: "gradient", backdropColors: ["#a5b4fc", "#f0abfc"], presets: ["chrome-gradient"] },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("ColorPicker", { label: "Pick your vibe", swatches: ["#f0abfc", "#c084fc", "#818cf8", "#67e8f9", "#86efac", "#fde68a"], value: "#c084fc", showHue: true }),
          h("Row", { gap: "sm", justify: "center" }, h("Button", { label: "Apply", icon: "sparkles" }), h("Button", { label: "Reset", variant: "ghost" })),
        ),
      ),
    ),
      [{ ref: "Pick your vibe", action: "setValue", args: ["#67e8f9"] }, { ref: "Pick your vibe", action: "setValue", args: ["#f0abfc"] }],
    ),
  },
  {
    component: "toast",
    style: "vaporwave-neon",
    styleLabel: "Vaporwave neon",
    prompt: "Toast notifications in vaporwave neon: deep purple night sky with stars, hot-pink and cyan neon tube outlines with glow. Show success, info and error toasts.",
    spec: toSpec(
      h(
        "Specimen",
        { tokens: { background: "#120428", foreground: "#fde7ff", primary: "#ff2bd6", primaryForeground: "#120428", accent: "#22d3ee", radius: 14 }, font: "geometric", backdrop: "starfield", backdropColors: ["#7c3aed", "#ff2bd6", "#ffffff"], presets: ["neon-glow"] },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("ToastPreview", { title: "Upload complete", description: "sunset_drive.wav is live.", tone: "success", action: "Play" }),
          h("ToastPreview", { title: "New message", description: "Synth Club: see you at midnight.", icon: "music" }),
          h("ToastPreview", { title: "Signal lost", description: "Reconnecting to the mainframe…", tone: "danger" }),
        ),
      ),
    ),
  },
  {
    component: "accordion",
    style: "paper-sketch",
    styleLabel: "Paper sketch",
    prompt: "An FAQ accordion that looks hand-drawn on paper: warm cream paper texture, ink-brown text, slightly uneven edges, handwritten font, one rust accent.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#efe6d2", foreground: "#3b2f20", primary: "#b45309", primaryForeground: "#fff7ed", surface: "#fbf6ea", border: "#3b2f2055", radius: 8 }, font: "handwritten", backdrop: "noise", backdropColors: ["#d6c7a1"], presets: ["paper"] },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("Heading", { text: "Questions, scribbled", level: 2 }),
          h("Accordion", {
            open: 1,
            items: [
              { title: "Who draws these?", content: "A model with a very steady hand." },
              { title: "Is the paper real?", content: "Only the texture. The coffee stain is imaginary." },
              { title: "Can I keep one?", content: "Copy the prompt and draw your own." },
            ],
          }),
        ),
      ),
    ),
      [{ ref: "Questions", action: "open", args: ["Who draws these?"] }, { ref: "Questions", action: "open", args: ["Can I keep one?"] }],
    ),
  },
  {
    component: "rating",
    style: "claymorphism",
    styleLabel: "Claymorphism",
    prompt: "A review card in claymorphism: puffy pastel pink surfaces with soft inner highlights, very round corners, friendly rounded type. Show a heart rating, a segmented filter and a submit button.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#fde2e4", foreground: "#5b2333", primary: "#ff8fab", primaryForeground: "#5b2333", surface: "#fff0f3", radius: 26, spacing: "airy" }, font: "rounded", presets: ["clay"] },
        h(
          "Card",
          { title: "How was your order?", description: "Squishy feedback, instantly." },
          h(
            "Stack",
            { gap: "md", align: "center" },
            h("Rating", { max: 5, value: 4, icon: "heart" }),
            h("SegmentedControl", { options: ["Taste", "Delivery", "Price"], value: "Taste" }),
            h("Button", { label: "Send love", icon: "heart" }),
          ),
        ),
      ),
    ),
      [{ ref: "Rating", action: "setValue", args: [5] }, { ref: "Options", action: "setValue", args: ["Delivery"] }],
    ),
  },
  {
    component: "command",
    style: "cyberpunk-neon",
    styleLabel: "Cyberpunk neon",
    prompt: "An inline command palette built with ui-sdk in a cyberpunk-neon style: black, acid-yellow and cyan neon outlines with glow, mono type. Two groups of commands with icons and shortcuts, and a toolbar above it.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#05050a", foreground: "#e7faff", primary: "#f5ff00", primaryForeground: "#05050a", accent: "#22d3ee", radius: 4, borderWidth: 1 }, font: "mono", backdrop: "grid", backdropColors: ["#22d3ee"], presets: ["neon-glow"] },
        h(
          "Stack",
          { gap: "md", align: "center" },
          h("Toolbar", { label: "Mode", items: [{ icon: "zap", toggle: true, pressed: true }, { icon: "lock", toggle: true }, { icon: "rocket", toggle: true }, { label: "Jack in", separatorBefore: true }] }),
          h("Command", {
            placeholder: "> run a protocol…",
            items: [
              { label: "Breach firewall", icon: "zap", shortcut: "⌘B", group: "Netrun" },
              { label: "Spoof identity", icon: "user", shortcut: "⌘I", group: "Netrun" },
              { label: "Encrypt channel", icon: "lock", group: "Netrun" },
              { label: "Call a cab", icon: "rocket", shortcut: "⌘T", group: "Street" },
              { label: "Play synth radio", icon: "music", group: "Street" },
            ],
          }),
        ),
      ),
    ),
      [{ ref: "Search commands", action: "setQuery", args: ["spoof"] }, { ref: "lock", action: "setPressed", args: [true] }],
    ),
  },
  {
    component: "combobox",
    style: "swiss",
    styleLabel: "Swiss / International",
    prompt: "A tag-picking combobox built with ui-sdk in a Swiss International style: white, black and Swiss red, strict grid, outlined surfaces, bold sans. A multi-select with chips, a single searchable select and a numeric stepper.",
    spec: withScript(
      toSpec(
      h(
        "Specimen",
        { tokens: { background: "#ffffff", foreground: "#111111", primary: "#e30613", primaryForeground: "#ffffff", surface: "#ffffff", border: "#111111", radius: 0, borderWidth: 2, spacing: "airy" }, font: "geometric", backdrop: "grid", backdropColors: ["#e5e5e5"], presets: ["outline-only"] },
        h(
          "Stack",
          { gap: "lg", align: "start" },
          h("Heading", { text: "Typeface Index", level: 1 }),
          h("Combobox", { label: "Families", multiple: true, options: ["Helvetica", "Univers", "Akzidenz", "Frutiger", "Neue Haas", "Grotesk"], value: ["Helvetica", "Akzidenz"], placeholder: "Add a family…" }),
          h("Row", { gap: "lg", align: "end" }, h("Combobox", { label: "Foundry", options: ["Linotype", "Haas", "Berthold", "Stempel"], placeholder: "Search foundries…" }), h("NumberInput", { label: "Point size", value: 48, min: 6, max: 144, step: 2, unit: "pt" })),
        ),
      ),
    ),
      [{ ref: "Families", action: "setValue", args: [["Helvetica", "Akzidenz", "Frutiger"]] }, { ref: "Point size", action: "increment" }, { ref: "Foundry", action: "setValue", args: ["Haas"] }],
    ),
  },
];
