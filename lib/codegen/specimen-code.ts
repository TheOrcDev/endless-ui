import type { Spec, UIElement } from "@json-render/core";

import { iconLabel } from "@/lib/catalog/icon-labels";
import type { FontId, PresetId, Skin, Tone } from "@/lib/catalog/schema-parts";
import { tokensToVars } from "@/lib/catalog/tokens-css";

/**
 * Turn a specimen spec into standalone, copy-pasteable React code built
 * directly on UI SDK components (`@ui-sdk/react/*`) + lucide icons, styled by
 * the shared `specimen.css`. The output mirrors components/specimen/parts so
 * the copied code looks and behaves like the preview.
 */

type P = Record<string, unknown>;
type Lines = string[];

const ICONS: Record<string, string> = {
  search: "Search", plus: "Plus", check: "Check", x: "X", "chevron-down": "ChevronDown", "chevron-right": "ChevronRight",
  settings: "Settings", user: "User", heart: "Heart", star: "Star", bell: "Bell", mail: "Mail", download: "Download",
  upload: "Upload", trash: "Trash2", pencil: "Pencil", play: "Play", pause: "Pause", sun: "Sun", moon: "Moon", lock: "Lock",
  zap: "Zap", sparkles: "Sparkles", gamepad: "Gamepad2", rocket: "Rocket", music: "Music", calendar: "Calendar",
  palette: "Palette", "arrow-right": "ArrowRight", home: "Home",
};

const NEXT_FONTS: Record<FontId, { name: string; options: string }> = {
  sans: { name: "Geist", options: `subsets: ["latin"]` },
  geometric: { name: "Space_Grotesk", options: `subsets: ["latin"]` },
  pixel: { name: "Silkscreen", options: `subsets: ["latin"], weight: ["400", "700"]` },
  "pixel-bold": { name: "Press_Start_2P", options: `subsets: ["latin"], weight: "400"` },
  terminal: { name: "VT323", options: `subsets: ["latin"], weight: "400"` },
  mono: { name: "Geist_Mono", options: `subsets: ["latin"]` },
  serif: { name: "Playfair_Display", options: `subsets: ["latin"]` },
  rounded: { name: "Nunito", options: `subsets: ["latin"]` },
  groovy: { name: "Shrikhand", options: `subsets: ["latin"], weight: "400"` },
  handwritten: { name: "Caveat", options: `subsets: ["latin"]` },
  condensed: { name: "Oswald", options: `subsets: ["latin"]` },
  slab: { name: "Roboto_Slab", options: `subsets: ["latin"]` },
  typewriter: { name: "Special_Elite", options: `subsets: ["latin"], weight: "400"` },
  wide: { name: "Unbounded", options: `subsets: ["latin"]` },
  "display-serif": { name: "Fraunces", options: `subsets: ["latin"]` },
  marker: { name: "Permanent_Marker", options: `subsets: ["latin"], weight: "400"` },
};

const GAP = { none: "0", xs: "0.25em", sm: "0.5em", md: "var(--sp-gap)", lg: "calc(var(--sp-gap) * 1.75)" } as const;
const ALIGN = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" } as const;
const JUSTIFY = { start: "flex-start", center: "safe center", between: "space-between", end: "safe flex-end" } as const;

class Ctx {
  imports = new Map<string, Set<string>>();
  icons = new Set<string>();
  presets: readonly PresetId[] = [];
  use(mod: string, ...names: string[]) {
    const set = this.imports.get(mod) ?? new Set<string>();
    names.forEach((n) => set.add(n));
    this.imports.set(mod, set);
  }
  icon(id: unknown, size = "1em"): string {
    const name = typeof id === "string" ? ICONS[id] : undefined;
    if (!name) return "";
    this.icons.add(name);
    return `<${name} aria-hidden="true" size="${size}" />`;
  }
  /** className + data-tone for a skinned surface. */
  surface(skin: unknown, tone: Tone, extra = ""): string {
    const s = (skin ?? {}) as NonNullable<Skin>;
    const presets = s.presets ?? this.presets;
    const cls = ["sf", ...presets.map((p) => `fx-${p}`), extra].filter(Boolean).join(" ");
    return `className=${q(cls)} data-tone=${q(s.tone ?? tone)}`;
  }
}

/** A JSX string literal attribute value / text child, always safely escaped. */
const q = (v: unknown) => `{${JSON.stringify(v)}}`;
/** Text child: plain JSX text when it's safe, otherwise an escaped string expression. */
const txt = (v: unknown) => {
  if (v == null || v === "") return "";
  const str = String(v);
  return /^[^{}<>&\n"'`]+$/.test(str) && str.trim() === str ? str : `{${JSON.stringify(str)}}`;
};
const styleObj = (o: Record<string, unknown>) => `style={${JSON.stringify(o)}}`;
const indent = (lines: Lines, n = 2) => lines.map((l) => " ".repeat(n) + l);

/** Build an element: tag with attributes and children lines. */
function el(tag: string, attrs: string[], children: Lines = []): Lines {
  const open = `<${[tag, ...attrs.filter(Boolean)].join(" ")}`;
  if (children.length === 0) return [`${open} />`];
  return [`${open}>`, ...indent(children), `</${tag}>`];
}

function render(spec: Spec, key: string, ctx: Ctx, seen: Set<string>): Lines {
  if (seen.has(key)) return [];
  seen.add(key);
  const node = spec.elements[key] as UIElement | undefined;
  if (!node) return [];
  const kids = (node.children ?? []).flatMap((k) => render(spec, k, ctx, seen));
  return gen(node.type, node.props as P, kids, ctx);
}

function gen(type: string, p: P, kids: Lines, ctx: Ctx): Lines {
  switch (type) {
    case "Stack":
      return el("div", [styleObj({ display: "flex", flexDirection: "column", gap: GAP[(p.gap as keyof typeof GAP) ?? "md"], alignItems: ALIGN[(p.align as keyof typeof ALIGN) ?? "stretch"] })], kids);
    case "Row":
      return el("div", [styleObj({ display: "flex", flexWrap: p.wrap === false ? "nowrap" : "wrap", gap: GAP[(p.gap as keyof typeof GAP) ?? "md"], alignItems: ALIGN[(p.align as keyof typeof ALIGN) ?? "center"], justifyContent: JUSTIFY[(p.justify as keyof typeof JUSTIFY) ?? "start"] })], kids);
    case "Heading": {
      const level = (p.level as number) ?? 2;
      const size = { 1: "1.75em", 2: "1.3em", 3: "1.05em" }[level as 1 | 2 | 3];
      // `level` is visual size; tags start at h2 so the component nests under the page's own h1.
      const tag = `h${level + 1}`;
      return [`<${tag} style={${JSON.stringify({ fontSize: size, fontWeight: 700, lineHeight: 1.2, margin: 0 })}}>${txt(p.text)}</${tag}>`];
    }
    case "Text": {
      const color = p.tone === "muted" ? "var(--muted-foreground)" : p.tone === "accent" ? "var(--accent)" : "inherit";
      const size = { xs: "0.75em", sm: "0.875em", md: "1em" }[(p.size as "xs") ?? "sm"];
      return [`<p style={${JSON.stringify({ margin: 0, fontSize: size, color, lineHeight: 1.5 })}}>${txt(p.text)}</p>`];
    }
    case "Label":
      return [`<span className="sp-label">${txt(p.text)}</span>`];
    case "Divider":
      ctx.use("@ui-sdk/react/separator", "Separator");
      return p.label ? el("div", [`className="sp-divider"`], ["<Separator decorative />", txt(p.label), "<Separator decorative />"]) : [`<Separator className="sp-divider-rule" />`];
    case "Card":
      return el("div", [ctx.surface(p.skin, "surface", "sp-card")], [
        ...(p.title || p.description ? el("div", [`className="sp-card-head"`], [...(p.title ? [`<div className="sp-card-title">${txt(p.title)}</div>`] : []), ...(p.description ? [`<div className="sp-card-desc">${txt(p.description)}</div>`] : [])]) : []),
        ...kids,
      ]);
    case "Button": {
      ctx.use("@ui-sdk/react/button", "Button");
      const v = (p.variant as string) ?? "primary";
      const tone: Tone = { primary: "primary", secondary: "muted", outline: "surface", ghost: "surface", destructive: "accent" }[v] as Tone;
      const icon = ctx.icon(p.icon);
      const iconOnly = !!icon && (!!p.iconOnly || !p.label);
      const text = iconOnly ? "" : txt(p.label);
      const body = p.iconPosition === "end" ? [text, icon] : [icon, text];
      return el("Button", [ctx.surface(p.skin, tone, "sp-button"), `data-variant=${q(v)}`, `data-size=${q(p.size ?? "md")}`, iconOnly ? `data-icon-only` : "", p.disabled ? "disabled" : "", iconOnly ? `aria-label=${q(p.label ?? iconLabel(p.icon) ?? "Button")}` : ""], body.filter(Boolean));
    }
    case "ButtonGroup":
      return el("div", [`role="group"`, `className=${q(p.attached ? "btn-group btn-group-attached" : "btn-group")}`], kids);
    case "Badge": {
      const t = (p.tone as string) ?? "primary";
      return el("span", [ctx.surface(p.skin, "primary", "sp-badge"), `data-badge=${q(p.variant ?? "solid")}`, `data-badge-tone=${q(t)}`], [ctx.icon(p.icon), txt(p.label)].filter(Boolean));
    }
    case "Input": {
      ctx.use("@ui-sdk/react/input", "Input");
      const field = el("span", [`className="sp-input-wrap"`], [
        ...(p.icon ? [`<span className="sp-input-icon">${ctx.icon(p.icon)}</span>`] : []),
        ...el("Input", [ctx.surface(p.skin, "surface", p.icon ? "sp-input sp-input-has-icon" : "sp-input"), `type=${q(p.type ?? "text")}`, p.placeholder ? `placeholder=${q(p.placeholder)}` : "", p.value ? `defaultValue=${q(p.value)}` : "", p.disabled ? "disabled" : "", p.label ? "" : `aria-label=${q(p.placeholder ?? "Text field")}`]),
      ]);
      if (!p.label) return field;
      ctx.use("@ui-sdk/react/field", "Field", "FieldLabel");
      return el("Field", [`className="sp-field"`, p.disabled ? "disabled" : ""], [`<FieldLabel className="sp-field-label">${txt(p.label)}</FieldLabel>`, ...field]);
    }
    case "Dropdown": {
      ctx.use("@ui-sdk/react/select", "Select", "SelectContent", "SelectItem", "SelectItemIndicator", "SelectItemText", "SelectTrigger", "SelectValue", ...(p.label ? ["SelectLabel"] : []));
      ctx.icons.add("ChevronDown");
      ctx.icons.add("Check");
      const options = (p.options as string[]) ?? [];
      const initial = typeof p.value === "string" && options.includes(p.value) ? p.value : null;
      return el("Select", [`items=${q(options)}`, initial ? `defaultValue=${q(initial)}` : "", `placeholder=${q(p.placeholder ?? "Select…")}`, p.disabled ? "disabled" : ""], [
        ...el("div", [`className="sp-field"`], [
          ...(p.label ? [`<SelectLabel className="sp-field-label">${txt(p.label)}</SelectLabel>`] : []),
          ...el("SelectTrigger", [ctx.surface(p.skin, "surface", "sp-select-trigger"), p.label ? "" : `aria-label=${q(p.placeholder ?? "Select")}`], [
            ...el("span", [`className="sp-inline"`], [ctx.icon(p.icon), "<SelectValue />"].filter(Boolean)),
            `<ChevronDown aria-hidden="true" size="1em" />`,
          ]),
        ]),
        ...el("SelectContent", [`sideOffset={6}`, ctx.surface(p.skin, "surface", "sp-menu")], options.flatMap((o) => el("SelectItem", [`value=${q(o)}`, `className="sp-menu-item"`], [`<SelectItemText>${txt(o)}</SelectItemText>`, `<SelectItemIndicator className="sp-end"><Check aria-hidden="true" size="1em" /></SelectItemIndicator>`]))),
      ]);
    }
    case "Menu": {
      ctx.use("@ui-sdk/react/menu", "Menu", "MenuContent", "MenuItem", "MenuTrigger");
      ctx.icons.add("ChevronDown");
      const items = (p.items as P[]) ?? [];
      const rows = items.flatMap((it) => {
        const label = it.label as string;
        const sep = it.separatorBefore ? (ctx.use("@ui-sdk/react/menu", "MenuSeparator"), [`<MenuSeparator className="sp-menu-sep" />`]) : [];
        if (it.checked != null) {
          ctx.use("@ui-sdk/react/menu", "MenuCheckboxItem", "MenuItemIndicator");
          ctx.icons.add("Check");
          return [...sep, ...el("MenuCheckboxItem", [`value=${q(label)}`, it.checked ? "defaultChecked" : "", `className="sp-menu-item"`], [`<MenuItemIndicator keepMounted className="sp-check-slot"><Check aria-hidden="true" size="1em" /></MenuItemIndicator>`, `<span>${txt(label)}</span>`, ...(it.shortcut ? [`<kbd className="sp-kbd">${txt(it.shortcut)}</kbd>`] : [])])];
        }
        return [...sep, ...el("MenuItem", [`value=${q(label)}`, `className="sp-menu-item"`, it.destructive ? "data-destructive" : ""], [ctx.icon(it.icon), `<span>${txt(label)}</span>`, ...(it.shortcut ? [`<kbd className="sp-kbd">${txt(it.shortcut)}</kbd>`] : [])].filter(Boolean))];
      });
      const body = p.title ? (ctx.use("@ui-sdk/react/menu", "MenuGroup", "MenuGroupLabel"), el("MenuGroup", [], [`<MenuGroupLabel className="sp-menu-title">${txt(p.title)}</MenuGroupLabel>`, ...rows])) : rows;
      return el("Menu", [], [
        ...el("MenuTrigger", [ctx.surface(p.skin, "surface", "sp-select-trigger sp-menu-trigger")], [ctx.icon(p.triggerIcon), txt(p.trigger ?? p.title ?? "Open menu"), `<ChevronDown aria-hidden="true" size="1em" />`].filter(Boolean)),
        ...el("MenuContent", [`sideOffset={6}`, ctx.surface(p.skin, "surface", "sp-menu")], body),
      ]);
    }
    case "Listbox": {
      ctx.use("@ui-sdk/react/listbox", "Listbox", "ListboxItem", "ListboxItemIndicator");
      ctx.icons.add("Check");
      const items = (p.items as P[]) ?? [];
      const labels = items.map((i) => i.label as string);
      const initial = typeof p.value === "string" && labels.includes(p.value) ? p.value : null;
      return el("Listbox", [p.multiple ? "multiple" : "", p.multiple ? `defaultValue=${q(initial ? [initial] : [])}` : initial ? `defaultValue=${q(initial)}` : "", `aria-label=${q(p.label ?? "Options")}`, ctx.surface(p.skin, "surface", "sp-menu sp-listbox")], items.flatMap((it) =>
        el("ListboxItem", [`value=${q(it.label)}`, `className="sp-menu-item"`], [ctx.icon(it.icon), `<span>${txt(it.label)}</span>`, ...(it.shortcut ? [`<kbd className="sp-kbd">${txt(it.shortcut)}</kbd>`] : []), `<ListboxItemIndicator className="sp-end"><Check aria-hidden="true" size="1em" /></ListboxItemIndicator>`].filter(Boolean)),
      ));
    }
    case "Toggle": {
      ctx.use("@ui-sdk/react/switch", "Switch", "SwitchThumb");
      const sw = el("Switch", [p.checked ? "defaultChecked" : "", p.disabled ? "disabled" : "", p.label ? "" : `aria-label="Toggle"`, ctx.surface(p.skin, "muted", "sp-switch")], [`<SwitchThumb className="sp-switch-thumb" />`]);
      return p.label ? el("label", [`className="sp-choice"`], [...sw, `<span>${txt(p.label)}</span>`]) : sw;
    }
    case "Checkbox":
      ctx.use("@ui-sdk/react/checkbox", "Checkbox", "CheckboxIndicator");
      ctx.icons.add("Check");
      return el("label", [`className="sp-choice"`], [
        ...el("Checkbox", [p.checked ? "defaultChecked" : "", p.disabled ? "disabled" : "", ctx.surface(p.skin, "surface", "sp-check")], [`<CheckboxIndicator aria-hidden="true" className="sp-inline"><Check size="0.8em" strokeWidth={3.5} /></CheckboxIndicator>`]),
        `<span>${txt(p.label)}</span>`,
      ]);
    case "RadioGroup": {
      ctx.use("@ui-sdk/react/radio", "Radio", "RadioGroup", "RadioIndicator");
      const options = (p.options as string[]) ?? [];
      const initial = typeof p.value === "string" && options.includes(p.value) ? p.value : options[0];
      const horizontal = p.orientation === "horizontal";
      return el("RadioGroup", [`defaultValue=${q(initial)}`, `aria-label=${q(p.label ?? "Options")}`, styleObj({ display: "flex", flexDirection: horizontal ? "row" : "column", gap: horizontal ? "1.1em" : "0.6em" })], options.flatMap((o) =>
        el("label", [`className="sp-choice"`], [...el("Radio", [`value=${q(o)}`, ctx.surface(p.skin, "surface", "sp-radio")], [`<RadioIndicator className="sp-radio-dot" />`]), `<span>${txt(o)}</span>`]),
      ));
    }
    case "Slider":
      ctx.use("@ui-sdk/react/slider", "Slider", "SliderControl", "SliderIndicator", "SliderThumb", "SliderTrack", ...(p.showValue ? ["SliderValue"] : []));
      return el("Slider", [`defaultValue={${Number(p.value ?? 50)}}`, `min={0}`, `max={100}`, `className="sp-slider"`, `style={{ width: 240 }}`], [
        ...(p.label || p.showValue ? el("div", [`className="sp-slider-head"`], [`<span>${txt(p.label)}</span>`, ...(p.showValue ? [`<SliderValue className="sp-muted" />`] : [])]) : []),
        ...el("SliderControl", [`className="sp-slider-control"`], el("SliderTrack", [ctx.surface(p.skin, "muted", "sp-slider-track")], [`<SliderIndicator className="sp-slider-range" />`, `<SliderThumb ${ctx.surface(p.skin, "surface", "sp-slider-thumb")} aria-label=${q(p.label ?? "Value")} />`])),
      ]);
    case "Tabs": {
      ctx.use("@ui-sdk/react/tabs", "Tabs", "TabsList", "TabsPanel", "TabsTab");
      const tabs = (p.tabs as P[]) ?? [];
      const v = (p.variant as string) ?? "pill";
      const initial = tabs.find((t) => t.label === p.value)?.label ?? tabs[0]?.label;
      return el("Tabs", [`defaultValue=${q(initial)}`, `className="sp-tabs"`, `data-variant=${q(v)}`, `style={{ width: 320 }}`], [
        ...el("TabsList", [`aria-label="Tabs"`, v === "underline" ? `className="sp-tabs-list"` : ctx.surface(p.skin, "muted", "sp-tabs-list")], tabs.map((t) => `<TabsTab value=${q(t.label)} className="sp-tab">${txt(t.label)}</TabsTab>`)),
        ...tabs.map((t) => `<TabsPanel value=${q(t.label)} ${ctx.surface(p.skin, "surface", "sp-tab-panel")}>${txt(t.content)}</TabsPanel>`),
      ]);
    }
    case "Accordion": {
      ctx.use("@ui-sdk/react/accordion", "Accordion", "AccordionHeader", "AccordionItem", "AccordionPanel", "AccordionTrigger");
      ctx.icons.add("ChevronDown");
      const items = (p.items as P[]) ?? [];
      const open = typeof p.open === "number" && items[p.open] ? [items[p.open].title] : [];
      return el("Accordion", ["collapsible", `defaultValue=${q(open)}`, `aria-label="Questions"`, ctx.surface(p.skin, "surface", "sp-accordion"), `style={{ width: 320 }}`], items.flatMap((it) =>
        el("AccordionItem", [`value=${q(it.title)}`, `className="sp-acc-item"`], [
          ...el("AccordionHeader", [`style={{ margin: 0 }}`], el("AccordionTrigger", [`className="sp-acc-trigger"`], [txt(it.title), `<ChevronDown className="sp-acc-chevron" aria-hidden="true" size="1em" />`])),
          ...el("AccordionPanel", [`className="sp-acc-content"`], [`<div className="sp-acc-inner">${txt(it.content)}</div>`]),
        ]),
      ));
    }
    case "Progress":
      ctx.use("@ui-sdk/react/progress", "Progress", "ProgressIndicator", "ProgressTrack", ...(p.showValue ? ["ProgressValue"] : []));
      return el("Progress", [`value={${Number(p.value ?? 0)}}`, `aria-label=${q(p.label ?? "Progress")}`, `className="sp-progress-root"`], [
        ...(p.label || p.showValue ? el("div", [`className="sp-slider-head"`], [`<span>${txt(p.label)}</span>`, ...(p.showValue ? [`<ProgressValue className="sp-muted" />`] : [])]) : []),
        ...el("ProgressTrack", [ctx.surface(p.skin, "muted", "sp-progress")], [`<ProgressIndicator className="sp-progress-bar" />`]),
      ]);
    case "Tooltip":
      ctx.use("@ui-sdk/react/tooltip", "Tooltip", "TooltipArrow", "TooltipContent", "TooltipTrigger");
      return el("Tooltip", [`delay={150}`], [
        `<TooltipTrigger ${ctx.surface(p.skin, "surface", "sp-select-trigger sp-small")}>${txt(p.trigger)}</TooltipTrigger>`,
        ...el("TooltipContent", [`side=${q(p.side ?? "top")}`, `sideOffset={8}`, ctx.surface(p.skin, "primary", "sp-tooltip")], [txt(p.content), `<TooltipArrow className="sp-tooltip-arrow" />`]),
      ]);
    case "ToastPreview": {
      ctx.use("@ui-sdk/react/toast", "toast");
      const tone = (p.tone as string) ?? "default";
      const call = tone === "success" ? "toast.success" : tone === "danger" ? "toast.error" : "toast";
      const fire = `() => ${call}(${JSON.stringify(p.title)}${p.description ? `, { description: ${JSON.stringify(p.description)} }` : ""})`;
      const toneIcon = { default: "Info", success: "CircleCheck", danger: "CircleAlert" }[tone] ?? "Info";
      if (!p.icon) ctx.icons.add(toneIcon);
      if (p.action) ctx.use("@ui-sdk/react/button", "Button");
      return el("div", [`className="sp-toast-wrap"`], [
        ...el("div", [ctx.surface(p.skin, "surface", "sp-toast"), `role="status"`], [
          `<span className="sp-toast-icon" data-toast-tone=${q(tone)}>${p.icon ? ctx.icon(p.icon) : `<${toneIcon} aria-hidden="true" size="1.1em" />`}</span>`,
          ...el("div", [`className="sp-toast-body"`], [`<strong>${txt(p.title)}</strong>`, ...(p.description ? [`<span className="sp-muted">${txt(p.description)}</span>`] : [])]),
          ...(p.action ? [`<Button ${ctx.surface(p.skin, "surface", "sp-button")} data-variant="outline" data-size="sm" onClick={${fire}}>${txt(p.action)}</Button>`] : []),
        ]),
        ...(p.action ? [] : [`<button type="button" className="sp-link-btn" onClick={${fire}}>Show toast</button>`]),
        `{/* Render <ToastRegion> once near your app root: see ui-sdk.dev/docs/react/components/toast */}`,
      ]);
    }
    case "ModalPreview": {
      ctx.use("@ui-sdk/react/alert-dialog", "AlertDialog", "AlertDialogBackdrop", "AlertDialogClose", "AlertDialogContent", "AlertDialogDescription", "AlertDialogTitle", "AlertDialogTrigger");
      return el("AlertDialog", [], [
        `<AlertDialogTrigger ${ctx.surface(p.skin, p.destructive ? "accent" : "primary", "sp-button")} data-variant=${q(p.destructive ? "destructive" : "primary")}>Open dialog</AlertDialogTrigger>`,
        `<AlertDialogBackdrop className="sp-backdrop" />`,
        ...el("AlertDialogContent", [ctx.surface(p.skin, "surface", "sp-dialog")], [
          `<AlertDialogTitle className="sp-dialog-title">${txt(p.title)}</AlertDialogTitle>`,
          ...(p.description ? [`<AlertDialogDescription className="sp-muted">${txt(p.description)}</AlertDialogDescription>`] : []),
          ...el("div", [`className="sp-dialog-actions"`], [
            ...(p.cancelLabel ? [`<AlertDialogClose ${ctx.surface(p.skin, "surface", "sp-button")} data-variant="ghost" data-size="sm">${txt(p.cancelLabel)}</AlertDialogClose>`] : []),
            `<AlertDialogClose value="confirm" ${ctx.surface(p.skin, p.destructive ? "accent" : "primary", "sp-button")} data-variant=${q(p.destructive ? "destructive" : "primary")} data-size="sm">${txt(p.confirmLabel)}</AlertDialogClose>`,
          ]),
        ]),
      ]);
    }
    case "Stepper": {
      ctx.icons.add("Check");
      const steps = (p.steps as string[]) ?? [];
      const cur = Math.min(Number(p.current ?? 0), steps.length - 1);
      return el("ol", [`className="sp-stepper"`], steps.flatMap((st, i) => {
        const state = i < cur ? "done" : i === cur ? "current" : "todo";
        return el("li", [`className="sp-step"`, `data-state=${q(state)}`, state === "current" ? `aria-current="step"` : ""], [`<span ${ctx.surface(p.skin, "surface", "sp-step-dot")} data-state=${q(state)}>${state === "done" ? `<Check aria-hidden="true" size="0.8em" strokeWidth={3} />` : i + 1}</span>`, `<span className="sp-step-label">${txt(st)}</span>`]);
      }));
    }
    case "Calendar": {
      ctx.use("@ui-sdk/react/calendar", "Calendar", "CalendarDay", "CalendarGrid", "CalendarHeading", "CalendarNext", "CalendarPrevious", "CalendarWeekday", "CalendarWeekdays", "CalendarWeeks");
      ctx.icons.add("ChevronLeft");
      ctx.icons.add("ChevronRight");
      const pad = (n: number) => String(n).padStart(2, "0");
      const y = Number(p.year), m = Number(p.month);
      const day = (d: number) => `${y}-${pad(m)}-${pad(Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`;
      const range = p.selected && p.rangeEnd ? [p.selected as number, p.rangeEnd as number].sort((a, b) => a - b) : null;
      return el("Calendar", [range ? `mode="range"` : "", `defaultValue=${q(range ? [day(range[0]), day(range[1])] : p.selected ? day(p.selected as number) : null)}`, `defaultMonth=${q(`${y}-${pad(m)}`)}`, `weekStartsOn={${(p.weekStart ?? "mon") === "mon" ? 1 : 0}}`, `aria-label="Calendar"`, ctx.surface(p.skin, "surface", "sp-cal")], [
        ...el("div", [`className="sp-cal-head"`], [`<CalendarPrevious className="sp-cal-nav" aria-label="Previous month"><ChevronLeft aria-hidden="true" size="1em" /></CalendarPrevious>`, `<CalendarHeading className="sp-cal-title" />`, `<CalendarNext className="sp-cal-nav" aria-label="Next month"><ChevronRight aria-hidden="true" size="1em" /></CalendarNext>`]),
        ...el("CalendarGrid", [`className="sp-cal-table"`], [`<CalendarWeekdays>{(index) => <CalendarWeekday index={index} className="sp-cal-dow" />}</CalendarWeekdays>`, `<CalendarWeeks>{(cell) => <CalendarDay value={cell.date} className="sp-cal-day" />}</CalendarWeeks>`]),
      ]);
    }
    case "ColorPicker": {
      ctx.use("@ui-sdk/react/color-picker", "ColorPicker", "ColorPickerInput", "ColorPickerSwatch", "ColorPickerSwatches", "ColorPickerSwatchItem", ...(p.showHue ? ["ColorPickerArea", "ColorPickerAreaThumb", "ColorPickerSlider", "ColorPickerSliderThumb"] : []));
      const swatches = ((p.swatches as string[]) ?? []).map((c) => c.slice(0, 7));
      return el("ColorPicker", [`aria-label=${q(p.label ?? "Colour")}`, `space="hsv"`, `format="hex"`, `defaultValue=${q(((p.value as string) ?? swatches[0] ?? "#000000").slice(0, 7))}`, ctx.surface(p.skin, "surface", "sp-colorpicker")], [
        ...(p.label ? [`<span className="sp-field-label">${txt(p.label)}</span>`] : []),
        ...(p.showHue ? [`<ColorPickerArea className="sp-color-area"><ColorPickerAreaThumb className="sp-color-thumb" /></ColorPickerArea>`, `<ColorPickerSlider channel="hue" className="sp-color-slider"><ColorPickerSliderThumb className="sp-color-thumb" /></ColorPickerSlider>`] : []),
        ...el("ColorPickerSwatches", [`aria-label="Presets"`, `className="sp-swatches"`], swatches.map((c) => `<ColorPickerSwatchItem value=${q(c)} className="sp-swatch" />`)),
        ...el("div", [`className="sp-color-preview"`], [`<ColorPickerSwatch className="sp-color-chip" />`, `<ColorPickerInput aria-label="Hex" ${ctx.surface(p.skin, "surface", "sp-color-input")} />`]),
      ]);
    }
    case "OtpInput": {
      ctx.use("@ui-sdk/react/otp-input", "OTPInput", "OTPInputGroup", "OTPInputSlot");
      const n = Number(p.length ?? 6);
      return el("div", [`className="sp-field sp-center"`], [
        ...(p.label ? [`<span className="sp-field-label">${txt(p.label)}</span>`] : []),
        ...el("OTPInput", [`maxLength={${n}}`, `pattern="digits"`, `defaultValue=${q(String(p.value ?? "").slice(0, n))}`, `aria-label=${q(p.label ?? "Verification code")}`, `autoComplete="one-time-code"`], el("OTPInputGroup", [`className="sp-otp-group"`], Array.from({ length: n }, (_, i) => `<OTPInputSlot index={${i}} ${ctx.surface(p.skin, "surface", "sp-otp")} />`))),
      ]);
    }
    case "Rating": {
      ctx.use("@ui-sdk/react/rating", "Rating", "RatingItem");
      const iconName = { star: "Star", heart: "Heart", zap: "Zap" }[(p.icon as "star") ?? "star"];
      ctx.icons.add(iconName);
      return el("div", [`className="sp-field sp-center"`], [
        ...(p.label ? [`<span className="sp-field-label">${txt(p.label)}</span>`] : []),
        ...el("Rating", [`aria-label=${q(p.label ?? "Rating")}`, `max={${Number(p.max ?? 5)}}`, `defaultValue={${Math.min(Number(p.value ?? 0), Number(p.max ?? 5))}}`, `className="sp-rating"`], [`<RatingItem className="sp-rating-btn"><${iconName} aria-hidden="true" className="sp-rating-icon" size="1.4em" /></RatingItem>`]),
      ]);
    }
    case "SegmentedControl": {
      ctx.use("@ui-sdk/react/segmented-control", "SegmentedControl", "SegmentedControlIndicator", "SegmentedControlItem");
      const options = (p.options as string[]) ?? [];
      return el("SegmentedControl", [`aria-label=${q(p.label ?? "Options")}`, `defaultValue=${q(typeof p.value === "string" && options.includes(p.value) ? p.value : options[0])}`, ctx.surface(p.skin, "muted", "sp-segmented")], [`<SegmentedControlIndicator className="sp-segment-indicator" />`, ...options.map((o) => `<SegmentedControlItem value=${q(o)} className="sp-segment">${txt(o)}</SegmentedControlItem>`)]);
    }
    case "Combobox": {
      ctx.use("@ui-sdk/react/combobox", "Combobox", "ComboboxContent", "ComboboxEmpty", "ComboboxInput", "ComboboxItem", "ComboboxItemIndicator", "ComboboxList", "ComboboxTrigger", ...(p.label ? ["ComboboxLabel"] : []));
      ctx.icons.add("Check");
      const options = (p.options as string[]) ?? [];
      const picked = ((p.value as string[]) ?? []).filter((v) => options.includes(v));
      const list = el("ComboboxContent", [`sideOffset={6}`, ctx.surface(p.skin, "surface", "sp-menu")], [`<ComboboxEmpty className="sp-menu-empty">Nothing matches.</ComboboxEmpty>`, ...el("ComboboxList", [], options.map((o) => `<ComboboxItem value=${q(o)} label=${q(o)} className="sp-menu-item">${txt(o)}<ComboboxItemIndicator className="sp-end"><Check aria-hidden="true" size="1em" /></ComboboxItemIndicator></ComboboxItem>`))]);
      const head = p.label ? [`<ComboboxLabel className="sp-field-label">${txt(p.label)}</ComboboxLabel>`] : [];
      if (p.multiple) {
        ctx.use("@ui-sdk/react/combobox", "ComboboxChip", "ComboboxChipRemove", "ComboboxChips", "ComboboxValue");
        ctx.icons.add("X");
        ctx.icons.add("ChevronDown");
        return el("Combobox", ["multiple", `defaultValue=${q(picked)}`], [
          ...el("div", [`className="sp-field"`, `style={{ width: 300 }}`], [...head, ...el("div", [ctx.surface(p.skin, "surface", "sp-combo-box")], [
            ...el("ComboboxChips", [`className="sp-chips"`], [
              ...el("ComboboxValue", [], [`{(state) => (state.value as string[]).map((value, i) => (`, `  <ComboboxChip key={value} value={value} ${ctx.surface(p.skin, "muted", "sp-chip")}>`, `    {state.labels[i]}`, `    <ComboboxChipRemove aria-label={\`Remove \${state.labels[i]}\`} className="sp-chip-x"><X aria-hidden="true" size="0.85em" /></ComboboxChipRemove>`, `  </ComboboxChip>`, `))}`]),
              `<ComboboxInput placeholder=${q(p.placeholder ?? "Add…")} className="sp-combo-input" />`,
            ]),
            `<ComboboxTrigger aria-label="Show options" className="sp-icon-btn"><ChevronDown aria-hidden="true" size="1em" /></ComboboxTrigger>`,
          ])]),
          ...list,
        ]);
      }
      ctx.icons.add("Search");
      ctx.icons.add("ChevronsUpDown");
      return el("Combobox", [picked[0] ? `defaultValue=${q(picked[0])}` : ""], [
        ...el("div", [`className="sp-field"`, `style={{ width: 260 }}`], [...head, ...el("div", [ctx.surface(p.skin, "surface", "sp-combo-box")], [`<Search aria-hidden="true" size="1em" className="sp-muted" />`, `<ComboboxInput placeholder=${q(p.placeholder ?? "Search…")} className="sp-combo-input" />`, `<ComboboxTrigger aria-label="Show options" className="sp-icon-btn"><ChevronsUpDown aria-hidden="true" size="1em" /></ComboboxTrigger>`])]),
        ...list,
      ]);
    }
    case "Command": {
      ctx.use("@ui-sdk/react/command", "Command", "CommandEmpty", "CommandInput", "CommandItem", "CommandList");
      ctx.icons.add("Search");
      const items = (p.items as P[]) ?? [];
      const groups = new Map<string, P[]>();
      for (const it of items) groups.set((it.group as string) ?? "", [...(groups.get((it.group as string) ?? "") ?? []), it]);
      const row = (it: P) => {
        if (it.shortcut) ctx.use("@ui-sdk/react/command", "CommandShortcut");
        return el("CommandItem", [`value=${q(it.label)}`, `className="sp-menu-item"`], [ctx.icon(it.icon), `<span>${txt(it.label)}</span>`, ...(it.shortcut ? [`<CommandShortcut className="sp-kbd">${txt(it.shortcut)}</CommandShortcut>`] : [])].filter(Boolean));
      };
      const body = [...groups.entries()].flatMap(([g, its]) => (g ? (ctx.use("@ui-sdk/react/command", "CommandGroup", "CommandGroupLabel"), el("CommandGroup", [`className="sp-command-group"`], [`<CommandGroupLabel className="sp-menu-title">${txt(g)}</CommandGroupLabel>`, ...its.flatMap(row)])) : its.flatMap(row)));
      return el("Command", [ctx.surface(p.skin, "surface", "sp-command")], [
        ...el("div", [`className="sp-command-search"`], [`<Search aria-hidden="true" size="1em" className="sp-muted" />`, `<CommandInput aria-label="Search commands" placeholder=${q(p.placeholder ?? "Type a command…")} className="sp-combo-input" />`]),
        `<CommandEmpty className="sp-menu-empty">No commands found.</CommandEmpty>`,
        ...el("CommandList", [`className="sp-command-list"`], body),
      ]);
    }
    case "NumberInput":
      ctx.use("@ui-sdk/react/number-input", "NumberInput", "NumberInputControl", "NumberInputDecrement", "NumberInputGroup", "NumberInputIncrement", ...(p.label ? ["NumberInputScrubArea"] : []));
      ctx.use("@ui-sdk/react/field", "Field", ...(p.label ? ["FieldLabel"] : []));
      ctx.icons.add("Minus");
      ctx.icons.add("Plus");
      return el("Field", [`className="sp-field"`], el("NumberInput", [`defaultValue={${Number(p.value ?? 0)}}`, p.min != null ? `min={${Number(p.min)}}` : "", p.max != null ? `max={${Number(p.max)}}` : "", `step={${Number(p.step ?? 1)}}`, `className="sp-number-root"`], [
        ...(p.label ? [`<NumberInputScrubArea className="sp-scrub"><FieldLabel className="sp-field-label">${txt(p.label)}</FieldLabel></NumberInputScrubArea>`] : []),
        ...el("NumberInputGroup", [ctx.surface(p.skin, "surface", "sp-number")], [`<NumberInputDecrement aria-label="Decrease" className="sp-icon-btn"><Minus aria-hidden="true" size="1em" /></NumberInputDecrement>`, `<NumberInputControl aria-label=${q(p.label ?? "Number")} className="sp-number-input" />`, ...(p.unit ? [`<span className="sp-number-unit">${txt(p.unit)}</span>`] : []), `<NumberInputIncrement aria-label="Increase" className="sp-icon-btn"><Plus aria-hidden="true" size="1em" /></NumberInputIncrement>`]),
      ]));
    case "TokenInput": {
      ctx.use("@ui-sdk/react/token-input", "TokenInput", "TokenInputEditor");
      const draft = ((p.parts as P[]) ?? []).map((x) => ("text" in x ? x.text : { type: x.kind, value: x.token, label: x.kind === "mention" ? `@${x.token}` : x.token }));
      return el("div", [`className="sp-field"`, `style={{ width: 340 }}`], [
        ...(p.label ? [`<span className="sp-field-label">${txt(p.label)}</span>`] : []),
        ...el("TokenInput", [`defaultValue={${JSON.stringify(draft)}}`, `tokenDeletion="whole"`], [`<TokenInputEditor aria-label=${q(p.label ?? "Prompt")} ${ctx.surface(p.skin, "surface", "sp-token-editor")} />`]),
      ]);
    }
    case "Tree": {
      ctx.use("@ui-sdk/react/tree", "Tree", "TreeGroup", "TreeItem", "TreeItemIndicator", "TreeItemLabel");
      ctx.icons.add("ChevronRight");
      const items = (p.items as P[]) ?? [];
      const open = ((p.expanded as string[]) ?? items.filter((i) => (i.children as unknown[])?.length).map((i) => i.label as string)).map((l) => `t:${l}`);
      const leaf = (label: unknown, icon: unknown, value: string) => el("TreeItem", [`value=${q(value)}`, `className="sp-tree-item"`], [`<TreeItemLabel className="sp-tree-label"><span className="sp-tree-spacer" />${ctx.icon(icon)}${txt(label)}</TreeItemLabel>`]);
      return el("Tree", [`aria-label=${q(p.label ?? "Files")}`, `defaultExpanded=${q(open)}`, ctx.surface(p.skin, "surface", "sp-tree")], items.flatMap((it) => {
        const children = (it.children as P[]) ?? [];
        if (!children.length) return leaf(it.label, it.icon, `t:${it.label}`);
        return el("TreeItem", [`value=${q(`t:${it.label}`)}`, `className="sp-tree-item"`], [
          `<TreeItemLabel className="sp-tree-label"><TreeItemIndicator className="sp-tree-chevron"><ChevronRight aria-hidden="true" size="1em" /></TreeItemIndicator>${ctx.icon(it.icon)}${txt(it.label)}</TreeItemLabel>`,
          ...el("TreeGroup", [`className="sp-tree-group"`], children.flatMap((c) => leaf(c.label, c.icon, `t:${it.label}/${c.label}`))),
        ]);
      }));
    }
    case "Toolbar": {
      ctx.use("@ui-sdk/react/toolbar", "Toolbar");
      const items = (p.items as P[]) ?? [];
      return el("Toolbar", [`aria-label=${q(p.label ?? "Toolbar")}`, ctx.surface(p.skin, "muted", "sp-toolbar")], items.flatMap((it, i) => {
        const name = (it.label ?? iconLabel(it.icon) ?? `Tool ${i + 1}`) as string;
        const sep = it.separatorBefore ? (ctx.use("@ui-sdk/react/toolbar", "ToolbarSeparator"), [`<ToolbarSeparator className="sp-toolbar-sep" />`]) : [];
        const body = [ctx.icon(it.icon), ...(it.label ? [`<span>${txt(it.label)}</span>`] : [])].filter(Boolean);
        if (it.toggle) {
          ctx.use("@ui-sdk/react/toggle", "Toggle");
          return [...sep, ...el("Toggle", [it.pressed ? "defaultPressed" : "", it.label ? "" : `aria-label=${q(name)}`, `className="sp-tool"`], body)];
        }
        ctx.use("@ui-sdk/react/toolbar", "ToolbarButton");
        return [...sep, ...el("ToolbarButton", [it.label ? "" : `aria-label=${q(name)}`, `className="sp-tool"`], body)];
      }));
    }
    case "DatePicker":
      ctx.use("@ui-sdk/react/date-picker", "DatePicker", "DatePickerContent", "DatePickerInput", "DatePickerTrigger");
      ctx.use("@ui-sdk/react/field", "Field", ...(p.label ? ["FieldLabel"] : []));
      ctx.icons.add("Calendar");
      return el("Field", [`className="sp-field"`], [
        ...(p.label ? [`<FieldLabel className="sp-field-label">${txt(p.label)}</FieldLabel>`] : []),
        ...el("DatePicker", [`defaultValue=${q(p.value ?? null)}`], [
          ...el("div", [ctx.surface(p.skin, "surface", "sp-combo-box"), `style={{ width: 240 }}`], [`<DatePickerInput ${p.label ? "" : `aria-label="Date" `}className="sp-combo-input" />`, `<DatePickerTrigger aria-label="Open calendar" className="sp-icon-btn"><Calendar aria-hidden="true" size="1em" /></DatePickerTrigger>`]),
          `<DatePickerContent sideOffset={6} ${ctx.surface(p.skin, "surface", "sp-menu sp-datepicker-panel")} />`,
        ]),
      ]);
    case "TimeInput":
      ctx.use("@ui-sdk/react/time-input", "TimeInput");
      ctx.use("@ui-sdk/react/field", "Field", ...(p.label ? ["FieldLabel"] : []));
      return el("Field", [`className="sp-field"`], [
        ...(p.label ? [`<FieldLabel className="sp-field-label">${txt(p.label)}</FieldLabel>`] : []),
        `<TimeInput defaultValue=${q(p.value ?? null)}${p.hourCycle ? ` hourCycle={${p.hourCycle}}` : ""}${p.label ? "" : ` aria-label="Time"`} ${ctx.surface(p.skin, "surface", "sp-time")} />`,
      ]);
    case "Pagination": {
      ctx.use("@ui-sdk/react/pagination", "Pagination", "PaginationEllipsis", "PaginationItem", "PaginationLink", "PaginationList", "PaginationNext", "PaginationPrevious");
      ctx.icons.add("ChevronLeft");
      ctx.icons.add("ChevronRight");
      const n = Number(p.pageCount ?? 5);
      const page = ctx.surface(p.skin, "surface", "sp-page").replace(/ data-tone="[^"]*"/, "");
      return el("Pagination", [`aria-label="Pagination"`, `pageCount={${n}}`, `defaultPage={${Math.min(Number(p.page ?? 1), n)}}`], [
        ...el("PaginationList", [`className="sp-pagination-list"`], [
          `{({ items }) => (`,
          `  <>`,
          `    <PaginationItem><PaginationPrevious ${page} aria-label="Previous page"><ChevronLeft aria-hidden="true" size="1em" /></PaginationPrevious></PaginationItem>`,
          `    {items.map((item, i) => (`,
          `      <PaginationItem key={\`\${item}-\${i}\`}>{typeof item === "number" ? <PaginationLink page={item} ${page} /> : <PaginationEllipsis className="sp-page-ellipsis" />}</PaginationItem>`,
          `    ))}`,
          `    <PaginationItem><PaginationNext ${page} aria-label="Next page"><ChevronRight aria-hidden="true" size="1em" /></PaginationNext></PaginationItem>`,
          `  </>`,
          `)}`,
        ]),
      ]);
    }
    case "Resizable": {
      ctx.use("@ui-sdk/react/resizable", "Resizable", "ResizableHandle", "ResizablePanel");
      const panels = (p.panels as P[]) ?? [];
      const vertical = p.orientation === "vertical";
      return el("Resizable", [`orientation=${q(vertical ? "vertical" : "horizontal")}`, ctx.surface(p.skin, "surface", "sp-resizable"), `data-orientation=${q(vertical ? "vertical" : "horizontal")}`], panels.flatMap((panel, i) => [
        ...(i > 0 ? [`<ResizableHandle aria-label=${q(`Resize ${panels[i - 1].label}`)} className="sp-handle" />`] : []),
        `<ResizablePanel${panel.size != null ? ` defaultSize={${Number(panel.size)}}` : ""} className="sp-panel"><span className="sp-panel-label">${txt(panel.label)}</span></ResizablePanel>`,
      ]));
    }
    default:
      return [`{/* ${type}: not exported */}`, ...kids];
  }
}

const pascal = (s: string) =>
  s
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join("") || "Specimen";

export interface SpecimenCode {
  componentName: string;
  tsx: string;
  install: string;
}

/** Generate the standalone component for one specimen. */
export function specimenToCode(spec: Spec, meta: { component: string; styleLabel: string }): SpecimenCode {
  const root = spec.elements[spec.root];
  const rp = (root?.props ?? {}) as P;
  const ctx = new Ctx();
  ctx.presets = (rp.presets as PresetId[]) ?? [];
  const seen = new Set<string>([spec.root]);
  const body = (root?.children ?? []).flatMap((k) => render(spec, k, ctx, seen));

  const font = (rp.font as FontId) ?? "sans";
  const nf = NEXT_FONTS[font];
  const vars = tokensToVars(rp.tokens as Parameters<typeof tokensToVars>[0], font, (rp.backdropColors as string[]) ?? [], { fontVar: false });
  const raw = `${pascal(meta.component)}${pascal(meta.styleLabel)}`;
  const componentName = /^[0-9]/.test(raw) ? `Specimen${raw}` : raw;

  const importLines = [...ctx.imports.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mod, names]) => `import { ${[...names].sort().join(", ")} } from "${mod}";`);
  if (ctx.icons.size) importLines.push(`import { ${[...ctx.icons].sort().join(", ")} } from "lucide-react";`);
  importLines.push(`import { ${nf.name} } from "next/font/google";`);

  const tsx = [
    `"use client";`,
    ``,
    `// ${meta.component} · ${meta.styleLabel} — generated by Endless UI, built with ui-sdk.`,
    `// Needs: pnpm add @ui-sdk/react @ui-sdk/core lucide-react, plus specimen.css (shared skin).`,
    ...importLines,
    ``,
    `import "./specimen.css";`,
    ``,
    `const font = ${nf.name}({ ${nf.options}, variable: "--sp-font" });`,
    ``,
    `// Design tokens for this specimen (read by specimen.css).`,
    `const tokens = ${JSON.stringify(vars, null, 2)} as React.CSSProperties;`,
    ``,
    `export function ${componentName}() {`,
    `  return (`,
    ...indent(
      el("div", [`className={\`specimen bd-${(rp.backdrop as string) ?? "solid"} \${font.variable}\`}`, `style={tokens}`], el("div", [`className=${q(`specimen-stage layout-${(rp.layout as string) ?? "center"}`)}`], body)),
      4,
    ),
    `  );`,
    `}`,
    ``,
  ].join("\n");

  return { componentName, tsx, install: "pnpm add @ui-sdk/react @ui-sdk/core lucide-react" };
}
