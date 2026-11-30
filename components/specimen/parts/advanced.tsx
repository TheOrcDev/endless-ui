"use client";

import {
  Combobox as UICombobox,
  ComboboxChip,
  ComboboxChipRemove,
  ComboboxChips,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@ui-sdk/react/combobox";
import { Command as UICommand, CommandEmpty, CommandGroup, CommandGroupLabel, CommandInput, CommandItem, CommandList, CommandShortcut } from "@ui-sdk/react/command";
import { DatePicker as UIDatePicker, DatePickerContent, DatePickerInput, DatePickerTrigger } from "@ui-sdk/react/date-picker";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { NumberInput as UINumberInput, NumberInputControl, NumberInputDecrement, NumberInputGroup, NumberInputIncrement, NumberInputScrubArea } from "@ui-sdk/react/number-input";
import { Pagination as UIPagination, PaginationEllipsis, PaginationItem, PaginationLink, PaginationList, PaginationNext, PaginationPrevious } from "@ui-sdk/react/pagination";
import { Resizable as UIResizable, ResizableHandle, ResizablePanel } from "@ui-sdk/react/resizable";
import { TimeInput as UITimeInput } from "@ui-sdk/react/time-input";
import { Toggle } from "@ui-sdk/react/toggle";
import { TokenInput as UITokenInput, TokenInputEditor, type TokenInputValue } from "@ui-sdk/react/token-input";
import { Toolbar as UIToolbar, ToolbarButton, ToolbarSeparator } from "@ui-sdk/react/toolbar";
import { Tree as UITree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree";
import { Calendar as CalendarIcon, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronsUpDown, Minus, Plus, Search, X } from "lucide-react";
import { Fragment } from "react";

import type { PropsOf } from "@/lib/catalog/defs";
import { iconLabel } from "@/lib/catalog/icon-labels";
import { useSurface } from "@/lib/catalog/specimen-context";
import { useSharedState } from "@/lib/state/client";

import { Icon } from "./icon";

const ic = { width: "1em", height: "1em" } as const;
const fieldLabel: React.CSSProperties = { fontSize: "0.8125em", fontWeight: 600 };

export function Combobox({ label, placeholder, options, value, multiple, skin }: PropsOf<"Combobox">) {
  const box = useSurface(skin, "surface");
  const panel = useSurface(skin, "surface");
  const chip = useSurface(skin, "muted");
  const picked = (value ?? []).filter((v) => options.includes(v));
  const [chosen, setChosen] = useSharedState<string | string[] | null>("value", multiple ? picked : (picked[0] ?? null));
  const list = (
    <ComboboxContent sideOffset={6} {...panel} className={`${panel.className} sp-menu`} style={{ ...panel.style, minWidth: "var(--anchor-width)" }}>
      <ComboboxEmpty className="sp-menu-empty">Nothing matches.</ComboboxEmpty>
      <ComboboxList>
        {options.map((o) => (
          <ComboboxItem key={o} value={o} label={o} className="sp-menu-item">
            {o}
            <ComboboxItemIndicator style={{ marginLeft: "auto", display: "inline-flex" }}>
              <Check style={ic} />
            </ComboboxItemIndicator>
          </ComboboxItem>
        ))}
      </ComboboxList>
    </ComboboxContent>
  );
  const head = label && <ComboboxLabel style={fieldLabel}>{label}</ComboboxLabel>;
  if (multiple) {
    return (
      <UICombobox multiple value={Array.isArray(chosen) ? chosen : []} onValueChange={(next, d) => setChosen(next as string[], d)}>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.4em", width: 300 }}>
          {head}
          <div {...box} className={`${box.className} sp-combo-box`}>
            <ComboboxChips className="sp-chips">
              <ComboboxValue>
                {(state) =>
                  (state.value as string[]).map((v, i) => (
                    <ComboboxChip key={v} value={v} {...chip} className={`${chip.className} sp-chip`}>
                      {state.labels[i]}
                      <ComboboxChipRemove aria-label={`Remove ${state.labels[i]}`} className="sp-chip-x">
                        <X style={{ width: "0.85em", height: "0.85em" }} />
                      </ComboboxChipRemove>
                    </ComboboxChip>
                  ))
                }
              </ComboboxValue>
              <ComboboxInput placeholder={placeholder ?? "Add…"} className="sp-combo-input" />
            </ComboboxChips>
            <ComboboxTrigger aria-label="Show options" className="sp-icon-btn">
              <ChevronDown style={ic} />
            </ComboboxTrigger>
          </div>
        </div>
        {list}
      </UICombobox>
    );
  }
  return (
    <UICombobox value={Array.isArray(chosen) ? null : chosen} onValueChange={(next, d) => setChosen(next as string | null, d)}>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4em", width: 260 }}>
        {head}
        <div {...box} className={`${box.className} sp-combo-box`}>
          <Search style={{ ...ic, opacity: 0.6, flexShrink: 0 }} />
          <ComboboxInput placeholder={placeholder ?? "Search…"} className="sp-combo-input" />
          <ComboboxTrigger aria-label="Show options" className="sp-icon-btn">
            <ChevronsUpDown style={ic} />
          </ComboboxTrigger>
        </div>
      </div>
      {list}
    </UICombobox>
  );
}

export function Command({ placeholder, items, skin }: PropsOf<"Command">) {
  const s = useSurface(skin, "surface");
  const groups = new Map<string, typeof items>();
  for (const it of items) groups.set(it.group ?? "", [...(groups.get(it.group ?? "") ?? []), it]);
  return (
    <UICommand {...s} className={`${s.className} sp-command`}>
      <div className="sp-command-search">
        <Search style={{ ...ic, opacity: 0.6 }} />
        <CommandInput aria-label="Search commands" placeholder={placeholder ?? "Type a command…"} className="sp-combo-input" />
      </div>
      <CommandEmpty className="sp-menu-empty">No commands found.</CommandEmpty>
      <CommandList className="sp-command-list">
        {[...groups.entries()].map(([g, its]) => {
          const rows = its.map((it) => (
            <CommandItem key={it.label} value={it.label} className="sp-menu-item">
              {it.icon && <Icon name={it.icon} size="1em" />}
              <span>{it.label}</span>
              {it.shortcut && <CommandShortcut className="sp-kbd">{it.shortcut}</CommandShortcut>}
            </CommandItem>
          ));
          return g ? (
            <CommandGroup key={g} className="sp-command-group">
              <CommandGroupLabel className="sp-menu-title">{g}</CommandGroupLabel>
              {rows}
            </CommandGroup>
          ) : (
            <Fragment key="_">{rows}</Fragment>
          );
        })}
      </CommandList>
    </UICommand>
  );
}

export function NumberInput({ label, value, min, max, step, unit, skin }: PropsOf<"NumberInput">) {
  const s = useSurface(skin, "surface");
  const [n, setN] = useSharedState<number | null>("value", value ?? 0);
  return (
    <Field style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
      <UINumberInput value={n} onValueChange={(next, d) => setN(next, d)} min={min ?? undefined} max={max ?? undefined} step={step ?? 1} className="sp-number-root">
        {label && (
          <NumberInputScrubArea className="sp-scrub">
            <FieldLabel style={fieldLabel}>{label}</FieldLabel>
          </NumberInputScrubArea>
        )}
        <NumberInputGroup {...s} className={`${s.className} sp-number`}>
          <NumberInputDecrement aria-label="Decrease" className="sp-icon-btn">
            <Minus style={ic} />
          </NumberInputDecrement>
          <NumberInputControl aria-label={label ?? "Number"} className="sp-number-input" />
          {unit && <span className="sp-number-unit">{unit}</span>}
          <NumberInputIncrement aria-label="Increase" className="sp-icon-btn">
            <Plus style={ic} />
          </NumberInputIncrement>
        </NumberInputGroup>
      </UINumberInput>
    </Field>
  );
}

export function TokenInput({ label, parts, skin }: PropsOf<"TokenInput">) {
  const s = useSurface(skin, "surface");
  const draft: TokenInputValue = parts.map((p) =>
    "text" in p ? p.text : { type: p.kind, value: p.token, label: p.kind === "mention" ? `@${p.token}` : p.token },
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4em", width: 340 }}>
      {label && <span style={fieldLabel}>{label}</span>}
      <UITokenInput defaultValue={draft} tokenDeletion="whole">
        <TokenInputEditor aria-label={label ?? "Prompt"} {...s} className={`${s.className} sp-token-editor`} />
      </UITokenInput>
    </div>
  );
}

export function Tree({ label, items, expanded, skin }: PropsOf<"Tree">) {
  const s = useSurface(skin, "surface");
  const open = (expanded ?? items.filter((i) => i.children?.length).map((i) => i.label)).map((l) => `t:${l}`);
  return (
    <UITree aria-label={label ?? "Files"} defaultExpanded={open} {...s} className={`${s.className} sp-tree`}>
      {items.map((it) => (
        <TreeItem key={it.label} value={`t:${it.label}`} className="sp-tree-item">
          <TreeItemLabel className="sp-tree-label">
            {it.children?.length ? (
              <TreeItemIndicator className="sp-tree-chevron">
                <ChevronRight style={ic} />
              </TreeItemIndicator>
            ) : (
              <span style={{ width: "1em" }} />
            )}
            {it.icon && <Icon name={it.icon} size="1em" />}
            {it.label}
          </TreeItemLabel>
          {it.children?.length ? (
            <TreeGroup className="sp-tree-group">
              {it.children.map((c) => (
                <TreeItem key={c.label} value={`t:${it.label}/${c.label}`} className="sp-tree-item">
                  <TreeItemLabel className="sp-tree-label">
                    <span style={{ width: "1em" }} />
                    {c.icon && <Icon name={c.icon} size="1em" />}
                    {c.label}
                  </TreeItemLabel>
                </TreeItem>
              ))}
            </TreeGroup>
          ) : null}
        </TreeItem>
      ))}
    </UITree>
  );
}

export function Toolbar({ label, items, skin }: PropsOf<"Toolbar">) {
  const s = useSurface(skin, "muted");
  return (
    <UIToolbar aria-label={label ?? "Toolbar"} {...s} className={`${s.className} sp-toolbar`}>
      {items.map((it, i) => {
        const name = it.label ?? iconLabel(it.icon) ?? `Tool ${i + 1}`;
        const content = (
          <>
            {it.icon && <Icon name={it.icon} size="1em" />}
            {it.label && <span>{it.label}</span>}
          </>
        );
        return (
          <Fragment key={i}>
            {it.separatorBefore && <ToolbarSeparator className="sp-toolbar-sep" />}
            {it.toggle ? (
              <ToolbarToggle index={i} initial={it.pressed ?? false} aria-label={it.label ? undefined : name}>
                {content}
              </ToolbarToggle>
            ) : (
              <ToolbarButton aria-label={it.label ? undefined : name} className="sp-tool">
                {content}
              </ToolbarButton>
            )}
          </Fragment>
        );
      })}
    </UIToolbar>
  );
}

/** One toggle in a Toolbar; each shares its own `pressed.<index>` state. */
function ToolbarToggle({ index, initial, children, ...rest }: { index: number; initial: boolean; children: React.ReactNode; "aria-label"?: string }) {
  const [pressed, setPressed] = useSharedState<boolean>(`pressed.${index}`, initial);
  return (
    <Toggle pressed={pressed} onPressedChange={setPressed} className="sp-tool" {...rest}>
      {children}
    </Toggle>
  );
}

export function DatePicker({ label, value, skin }: PropsOf<"DatePicker">) {
  const field = useSurface(skin, "surface");
  const panel = useSurface(skin, "surface");
  const [date, setDate] = useSharedState<string | null>("value", value ?? null);
  return (
    <Field style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
      {label && <FieldLabel style={fieldLabel}>{label}</FieldLabel>}
      <UIDatePicker value={date} onValueChange={(next, d) => setDate(typeof next === "string" ? next : null, d)}>
        <div {...field} className={`${field.className} sp-combo-box`} style={{ ...field.style, width: 240 }}>
          <DatePickerInput aria-label={label ? undefined : "Date"} className="sp-combo-input" />
          <DatePickerTrigger aria-label="Open calendar" className="sp-icon-btn">
            <CalendarIcon style={ic} />
          </DatePickerTrigger>
        </div>
        <DatePickerContent sideOffset={6} {...panel} className={`${panel.className} sp-menu sp-datepicker-panel`} />
      </UIDatePicker>
    </Field>
  );
}

export function TimeInput({ label, value, hourCycle, skin }: PropsOf<"TimeInput">) {
  const s = useSurface(skin, "surface");
  const [time, setTime] = useSharedState<string | null>("value", value ?? null);
  return (
    <Field style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
      {label && <FieldLabel style={fieldLabel}>{label}</FieldLabel>}
      <UITimeInput value={time} onValueChange={(next, d) => setTime(next, d)} hourCycle={hourCycle ?? undefined} aria-label={label ? undefined : "Time"} {...s} className={`${s.className} sp-time`} />
    </Field>
  );
}

export function Pagination({ pageCount, page, skin }: PropsOf<"Pagination">) {
  // State-driven surface: CSS sets --fx-bg per page state, so no inline tone vars.
  const { className, "data-tone": tone } = useSurface(skin, "surface");
  const s = { className, "data-tone": tone };
  const [current, setCurrent] = useSharedState<number>("page", Math.min(page ?? 1, pageCount));
  return (
    <UIPagination aria-label="Pagination" pageCount={pageCount} page={current} onPageChange={setCurrent} className="sp-pagination">
      <PaginationList className="sp-pagination-list">
        {({ items }) => (
          <>
            <PaginationItem>
              <PaginationPrevious {...s} className={`${s.className} sp-page`} aria-label="Previous page">
                <ChevronLeft style={ic} />
              </PaginationPrevious>
            </PaginationItem>
            {items.map((item, i) => (
              <PaginationItem key={`${item}-${i}`}>
                {typeof item === "number" ? <PaginationLink page={item} {...s} className={`${s.className} sp-page`} /> : <PaginationEllipsis className="sp-page-ellipsis" />}
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext {...s} className={`${s.className} sp-page`} aria-label="Next page">
                <ChevronRight style={ic} />
              </PaginationNext>
            </PaginationItem>
          </>
        )}
      </PaginationList>
    </UIPagination>
  );
}

export function Resizable({ panels, orientation, skin }: PropsOf<"Resizable">) {
  const s = useSurface(skin, "surface");
  const vertical = orientation === "vertical";
  return (
    <UIResizable orientation={vertical ? "vertical" : "horizontal"} {...s} className={`${s.className} sp-resizable`} data-orientation={vertical ? "vertical" : "horizontal"}>
      {panels.map((p, i) => (
        <Fragment key={p.label}>
          {i > 0 && <ResizableHandle aria-label={`Resize ${panels[i - 1].label}`} className="sp-handle" />}
          <ResizablePanel defaultSize={p.size ?? undefined} className="sp-panel">
            <span className="sp-panel-label">{p.label}</span>
          </ResizablePanel>
        </Fragment>
      ))}
    </UIResizable>
  );
}
