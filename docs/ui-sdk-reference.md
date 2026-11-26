# @ui-sdk/react 0.1.0-beta.13 API reference (compact)

## 0. Conventions (llms.txt, installation.md, styling-and-animation.md, state-and-events.md, popups.md, server-rendering.md)

- Install: `npm install @ui-sdk/react @ui-sdk/core` (`@ui-sdk/core` is a peer dependency). Needs React 19 and `@types/react` 19.2.10 or newer.
- No root import from `@ui-sdk/react`. Import each component from its own entry, for example `import { Button } from "@ui-sdk/react/button"`. Parts from the same entry are imported together.
- No provider is needed. Parts find their root through React context. Popups use the top layer, so no Portal or Positioner part exists.
- Styling: components render unstyled. Each part gets `data-slot="<name>"` (for example `select-trigger`) and state attributes (for example `data-open`, `data-pressed`, `data-disabled`). Use these rather than generated IDs.
- `className`, `style` and `children` can be functions of the part's state. `render` replaces the element (for example `render={<a href="/settings" />}`); your handler runs first and `event.preventDefault()` skips the built-in one. Class names, styles and refs combine.
- Default look: `import "@ui-sdk/core/web.css"` once (Next.js: top of `app/layout.tsx`; Vite: top of `main.tsx`). With Tailwind, put this in the global stylesheet instead:
  ```css
  @layer ui-sdk;
  @import "tailwindcss";
  @import "@ui-sdk/core/web.css" layer(components);
  ```
  `@layer ui-sdk;` must come before the Tailwind import. CSS Modules load too late to set the layer, so keep that line in the global stylesheet.
- ui-sdk layer: a few behaviours need CSS (closed popups hidden, sheet backdrop). Without web.css, add to the global stylesheet:
  ```css
  @layer ui-sdk {
    :where([data-slot][hidden]:not([hidden="until-found"])) {
      display: none !important;
    }
  }
  ```
- Popups (Popover, Dialog, Drawer, Tooltip, Hover Card) lose the browser's popover border, padding and background from the layer. Menu, Select, Combobox and Date Picker keep them, so give those a `border`, `padding` and `background`. web.css already does.
- Props: controlled uses `value`/`onValueChange`, `open`/`onOpenChange`, `checked`/`onCheckedChange`, `pressed`/`onPressedChange`. Uncontrolled uses `defaultValue`, `defaultOpen`, `defaultChecked`, `defaultPressed`, `defaultPage`, `defaultLayout`, and so on. The component requests the next value and your callback must update state. Keeping the value unchanged keeps it unchanged.
- Change callbacks: `(value, details)`. `details.reason` names the cause (for example `trigger-press`, `escape-key`, `outside-press`, `item-press`, `imperative`, `reset`), `details.event`, `details.source` (`keyboard|mouse|touch|pen|virtual|programmatic|agent`), `details.cancel()` stops the change. `onValueChange` never runs on mount.
- Empty values: Select, Tabs, RadioGroup, SegmentedControl, Rating and Command report `null` for nothing. Accordion and ToggleGroup always use arrays. A multiple Select or Combobox uses an array.
- Controllers: many components accept `controller={createXController()}` (for example `createSelectController`, `createToggleController`, `createCheckboxController`, `createInputController`, `createMenuController`, `createAccordionController`) to drive state from outside the React tree. Write methods return `false` when canceled.
- `debug` (boolean) on any root logs state changes and reasons in development builds.
- Popup placement props (shared): `side` (top|bottom|left|right|start|end), `align` (start|center|end), `sideOffset`, `alignOffset`, `collisionPadding`, `arrowPadding`, `anchor` (element, CSS selector, `{x,y}`, or anything with `getBoundingClientRect()`), `container`. Popups flip and shift when there is not enough room.
- Dismissal: `dismissible={false}` stops Escape, outside press, focus leaving, Back and sheet swipes. Triggers, Close parts and controllers can still close it. `onDismissAttempt(details)` runs when a refused dismissal was made on purpose.
- Modal and sheet: `modal` makes the rest of the page inert and locks scroll. `presentation="auto"` turns Menu, Select, Combobox, Autocomplete, Popover and Dialog into a bottom sheet on small touch screens. `presentation="sheet"` always uses a sheet.
- Focus: dialogs, alert dialogs, drawers and popovers move focus in when opened. `initialFocus` (`"auto"`, `"content"`, `"none"`, a selector, element, or function) controls where. Closing returns focus to the trigger, or to `finalFocus` (`"none"`, selector, element or function).
- Mounting: closed popup content unmounts after its exit animation. `keepMounted` keeps it in the page hidden. `onOpenChangeComplete(open)` runs after animations finish.
- `hiddenUntilFound` keeps closed panels findable with the browser's find-in-page (`hidden="until-found"`).
- Animation: popup content gets `data-starting-style` on its first frame and `data-ending-style` while exiting. The content stays mounted until its exit transition or animation finishes. `data-closed` describes state only and does not keep the element around for an exit.
- CSP: a policy without `'unsafe-inline'` in `style-src` blocks the CSS ui-sdk injects. Add `<meta property="csp-nonce" nonce="your-nonce" />` to `<head>`, and `style-src-attr 'unsafe-inline'` because some server-rendered style attributes exist. Without a nonce, ui-sdk uses constructed style sheets.
- Agent bridge (experimental): `import { createAgent, registerTools, agentTools } from "@ui-sdk/react/agent"`. Also `@ui-sdk/react/observe` (`withSource`, `ObservedChange`), `@ui-sdk/react/history`, `@ui-sdk/react/primitive` (`createParts`, `renderElement`, `usePrimitive`, `usePart`, `PartProps`), `@ui-sdk/react/overlays` (`OverlayHost`, `createOverlays`), `@ui-sdk/react/preferences`, `@ui-sdk/react/async-options` (`useAsyncOptions`). Not needed for basic use.
- `data-agent-confirm`, `data-agent-hidden`, `data-agent-secret` marks exist for the agent bridge. Password, card and one-time-code fields are treated as secret.

### "use client" and server rendering (server-rendering.md)
- Components can be rendered directly from a React Server Component (for example Next.js). Their modules already contain `"use client"`. Example: `<Toggle defaultPressed>Bold</Toggle>` in a server page sends `aria-pressed="true"` and hydrates later.
- Your own component that owns state, callbacks or render functions needs `"use client"` at the top of its file. Functions cannot cross from a Server Component as props.
- Wrapper that only renders markup can stay on the server:
  ```tsx
  import { renderElement, type PartProps } from "@ui-sdk/react/primitive"

  function Card({ render, ...props }: PartProps<"div">) {
    return renderElement("div", { ...props, "data-card": "" }, render)
  }
  ```
- Custom parts built with `usePrimitive`, `usePart` or `createParts` go in a client module.
- Initial HTML from the server includes ARIA state and tab stops. Event handlers attach at hydration.
- Closed content kept in the page (for example a tooltip's) carries `hidden`. ui-sdk's CSS arrives only after a component mounts, so add the `@layer ui-sdk` rule above on non-Tailwind setups.
- Preferences (color scheme, skin tone) use `<Preferences preferences={[...]}>` from `@ui-sdk/react/preferences`, rendered at the top of `<body>`. For a global preference, `<html suppressHydrationWarning>` is needed. Cookie-backed preferences use `createCookieStorage` from `@ui-sdk/core`. Pass `nonce` to `Preferences` for a strict CSP.

---

## 1. Components

### Button
- Import: `import { Button } from "@ui-sdk/react/button"`
- Minimal: `<Button onClick={() => save()}>Save</Button>`
- Props: `disabled`, `focusableWhenDisabled` (keeps it in the tab order with `aria-disabled`), `type` (`"button"|"reset"|"submit"`, default `"button"`), `pendingAnnouncement`, `onClick(event, { source })`. A handler may return a Promise, and the button is `pending` until it settles. No default or controlled value.
- Data: `data-slot="button"`, `data-pending`, `data-disabled`. No CSS vars.
- Helper: `withSource` from `@ui-sdk/react/observe`, for handlers that change state after `await`.

### Toggle / ToggleGroup / ToggleIcon
- Import: `import { Toggle, ToggleGroup, ToggleIcon } from "@ui-sdk/react/toggle"`
- Minimal: `<Toggle aria-label="Star"><ToggleIcon><StarIcon /></ToggleIcon></Toggle>`
- Uncontrolled: `<Toggle defaultPressed>` (`defaultPressed?: boolean`). Controlled: `pressed` plus `onPressedChange(pressed, details)`.
- Group: `ToggleGroup` with `value` (`T[]`) / `defaultValue` (`T[]`) / `onValueChange(value, details)`, plus `multiple`, `deselectable`, `disabled`, `orientation`, `loop`. Each Toggle inside needs `value: string`.
- Data: Toggle has `data-pressed`, `data-disabled`, `data-orientation`, `data-has-icon`. ToggleGroup has `data-orientation`, `data-disabled`, `data-has-icons`. ToggleIcon has `data-mirror`.

### Switch
- Import: `import { Switch, SwitchThumb } from "@ui-sdk/react/switch"`
- Minimal: `<label>Airplane mode <Switch><SwitchThumb /></Switch></label>` (the thumb is required for the slide animation; wrap in a label).
- Uncontrolled: `defaultChecked?: boolean`. Controlled: `checked` plus `onCheckedChange(checked, details)`. Also `name`, `value`, `form`, `required`, `readOnly`, `disabled`, `controller`.
- Data on Switch: `data-checked`, `data-unchecked`, `data-disabled`, `data-readonly`, `data-required`, `data-invalid` (not on the thumb). SwitchThumb has the same minus `invalid`. No CSS vars.

### Checkbox / CheckboxIndicator / CheckboxGroup
- Import: `import { Checkbox, CheckboxIndicator, CheckboxGroup } from "@ui-sdk/react/checkbox"`
- Minimal: `<label><Checkbox><CheckboxIndicator aria-hidden="true">✓</CheckboxIndicator></Checkbox>Accept terms and conditions</label>`
- `checked`/`defaultChecked` are `boolean | "indeterminate"` (`CheckedState`). `onCheckedChange(checked, details)`. A `parent` checkbox controls its group (`allValues` renders it on the server).
- Group: `value: T[]`, `defaultValue: T[]`, `onValueChange(value, details)`, `allValues`, `disabled`, `readOnly`, `required`, `name`, `form`.
- Data: Checkbox and CheckboxIndicator have `data-checked`, `data-unchecked`, `data-indeterminate`, `data-disabled`, `data-readonly`, `data-required`, plus `data-starting-style` and `data-ending-style` on the indicator. CheckboxIndicator takes `keepMounted`. CheckboxGroup has `data-disabled`, `data-required`.

### Radio / RadioGroup / RadioIndicator
- Import: `import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"`
- Minimal (from docs):
  ```tsx
  import { Field, FieldLabel } from "@ui-sdk/react/field"
  import { Radio, RadioGroup, RadioIndicator } from "@ui-sdk/react/radio"

  function Example() {
    return (
      <Field>
        <FieldLabel>Shipping speed</FieldLabel>
        <RadioGroup defaultValue="standard">
          <label>
            <Radio value="standard">
              <RadioIndicator />
            </Radio>
            Standard
          </label>
          <label>
            <Radio value="express">
              <RadioIndicator />
            </Radio>
            Express
          </label>
        </RadioGroup>
      </Field>
    )
  }

  export { Example }
  ```
- Group: `value: T | null`, `defaultValue: T | null`, `onValueChange(value, details)`, `disabled`, `readOnly`, `required`, `name`, `form`, `loop`. Radio: `value: string` (required), `disabled`.
- Data: RadioGroup has `data-readonly`, `data-required`, `data-disabled`. Radio and RadioIndicator have `data-checked`, `data-unchecked`, `data-disabled`, `data-readonly`, `data-required`. RadioIndicator also has `data-starting-style` and `data-ending-style`.

### Slider
- Import: `import { Slider, SliderValue, SliderControl, SliderTrack, SliderIndicator, SliderThumb } from "@ui-sdk/react/slider"`
- Minimal (from docs):
  ```tsx
  "use client"
  import {
    Slider,
    SliderValue,
    SliderControl,
    SliderTrack,
    SliderIndicator,
    SliderThumb,
  } from "@ui-sdk/react/slider"

  function VolumeSlider() {
    return (
      <Slider defaultValue={50}>
        <SliderValue />
        <SliderControl>
          <SliderTrack>
            <SliderIndicator />
            <SliderThumb aria-label="Volume" />
          </SliderTrack>
        </SliderControl>
      </Slider>
    )
  }

  export { VolumeSlider }
  ```
- Value: a number for one thumb, or an array with one number per thumb (for example `[20, 80]`). `defaultValue` is the uncontrolled start. Controlled: `value` plus `onValueChange(value, details)` (fires on every drag step; `details.thumb` says which moved), and `onValueCommit(value, details)` (fires once when the interaction ends, for saving).
- Other props: `min`, `max`, `step`, `largeStep`, `minStepsBetweenThumbs`, `orientation` (`horizontal|vertical`), `format` (Intl options or a function), `locale`, `name` (a range submits as `"start/end"`), `form`, `disabled`, `readOnly`, `required`. SliderThumb takes `index` (number, from 0).
- Naming: a single thumb takes `aria-label` or a `FieldLabel` in a Field. Each thumb in a range needs its own `aria-label`.
- Data: all parts have `data-orientation`, `data-disabled`, `data-dragging`. SliderThumb also has `data-index`.
- CSS vars: `--slider-indicator-start` and `--slider-indicator-size` (percent, on SliderIndicator). `--slider-thumb-position` (percent, on SliderThumb). Thumbs and indicator are positioned by inline `%` styles.

### Select
- Import: `import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@ui-sdk/react/select"`. Also exported: `SelectClear`, `SelectGroup`, `SelectGroupLabel`, `SelectItemIndicator`, `SelectItemText`, `SelectInput`, `SelectEmpty`, `SelectStatus`, `SelectSelectAll`, `SelectSeparator`, `SelectValueIcon`, `SelectArrow`, `SelectItemIcon`, `SelectList`, and the `ListData` type.
- Minimal (from docs):
  ```tsx
  import {
    Select,
    SelectContent,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
  } from "@ui-sdk/react/select"

  function Example() {
    return (
      <Select placeholder="Select a role">
        <SelectLabel>Role</SelectLabel>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="viewer">Viewer</SelectItem>
          <SelectItem value="editor">Editor</SelectItem>
        </SelectContent>
      </Select>
    )
  }

  export { Example }
  ```
- Data as items (from docs): `<Select items={["Free", "Pro"]} />` (a string is both value and label), or `items={[{ value: "pro", label: "Pro plan" }]}`. Groups: `{ type: "group", label: "Contact sales", items: ["Enterprise"] }`. Separators: `{ type: "separator" }`. Also `keywords?: string[]` and `disabled` per item. Keeping `items` on the root lets the trigger show labels before the list opens and during SSR.
- Value: `value: T | T[] | null` (controlled), `defaultValue` (uncontrolled), `onValueChange(value, details)`. Object values need `itemToValue`, `itemToLabel` (for values whose item is not rendered), and `isItemEqualToValue`. Other props: `multiple`, `open`/`defaultOpen`/`onOpenChange(open, details)`, `onOpenChangeComplete`, `query`/`defaultQuery`/`onQueryChange`, `filter` (`"contains"|"startsWith"`, or a function), `emptyItems`, `status`, `onLoadMore`, `announcement`, `placeholder`, `loop`, `virtualFocus`, `modal` (`"pointer"|boolean`), `presentation` (`"popover"|"sheet"|"auto"`), `container`, `name`, `form`, `required`, `readOnly`, `disabled`, `autoComplete`, `dismissible`, `onDismissAttempt`, `onHighlight(value, details)`, `controller` (`createSelectController()`).
- `SelectItem`: `value: T` (required), `label` (text shown and typed-matched, not the accessible name), `disabled`, `index` (for virtualized lists). `SelectValue`: `placeholder`, `maxLabels`, `getMoreLabel`.
- Popup props on `SelectContent`: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding`, `arrowPadding`, `anchor`, `container`, `alignItemWithTrigger` (overlaps the trigger so the selected item sits on it), `keepMounted`.
- Data: SelectTrigger has `data-open`, `data-closed`, `data-disabled`, `data-placeholder`, `data-readonly`, `data-required`. SelectContent has `data-open`, `data-closed`, `data-presentation` (`popover|sheet`), `data-side`, `data-align`, `data-modality` (`keyboard|pointer`), `data-has-icons`, `data-starting-style`, `data-ending-style`. SelectItem has `data-selected`, `data-disabled`, `data-highlighted`, `data-has-icon`. SelectItemText has `data-matched`. SelectEmpty and SelectStatus have `data-loading` and `data-empty`. SelectClear has `data-disabled`. SelectValue has `data-placeholder`.
- CSS vars on SelectContent: `--anchor-width` (use to match trigger width), `--anchor-height`, `--available-width`, `--available-height` (for max-height; not inherited, so copy it to a custom property on a child), `--transform-origin`, `--arrow-offset`, and the `--drawer-*` and `--sheet-backdrop` vars while presenting as a sheet. Viewport: `--keyboard-inset`, `--visual-viewport-width|height|top`.
- Popup: rendered in place in the top layer, no portal. Use `container` for shadow roots and iframes. Use `anchor` to position against another element.

### Menu (plus MenuTrigger, MenuContent, MenuItem, MenuCheckboxItem, MenuRadioItem, MenuItemIndicator, MenuItemIcon, MenuContextTrigger)
- Import: `import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu"` (other parts from the same entry).
- Minimal (from docs):
  ```tsx
  import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu"

  function Example() {
    return (
      <Menu>
        <MenuTrigger>Actions</MenuTrigger>
        <MenuContent>
          <MenuItem value="rename">Rename</MenuItem>
          <MenuItem value="duplicate">Duplicate</MenuItem>
        </MenuContent>
      </Menu>
    )
  }

  export { Example }
  ```
- Link item: `<MenuItem render={<a href="/settings" />}>Settings</MenuItem>`.
- Root props: `open`/`defaultOpen`/`onOpenChange(open, details)`, `onAction(value, details)` (plain items, including submenus), `onCheckedChange` (checkbox items), `onValueChange` (radio groups), `onPayloadChange`, `items` (MenuData, data-driven), `itemShortcuts`, `loop`, `delay` (submenu open delay, ms), `modal`, `presentation`, `dismissible`, `container`, `controller` (`createMenuController()`), `pendingAnnouncement`.
- Trigger: `disabled`, `focusableWhenDisabled`, `payload`, `shortcut` (for example `"mod+j"`), `controller`. MenuContextTrigger (right-click area): `disabled`, `payload`, `controller`.
- Positioning: in place, top layer. Content takes the same popup props and CSS vars as Select.
- Data: MenuTrigger has `data-open` and `data-closed`. MenuContent has `data-open`, `data-closed`, `data-presentation`, `data-nested`, `data-side`, `data-align`, `data-has-icons`, `data-starting-style`, `data-ending-style`. MenuItem has `data-highlighted`, `data-disabled`, `data-has-icon`. MenuCheckboxItem and MenuRadioItem have `data-checked`, `data-unchecked`, `data-highlighted`. MenuItemIcon has `data-mirror`.

### Tabs (plus TabsList, TabsTab, TabsPanel, TabsIndicator, TabsTabIcon)
- Import: `import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"`
- Minimal (from docs):
  ```tsx
  import { Tabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs"

  function Example() {
    return (
      <Tabs defaultValue="account">
        <TabsList aria-label="Settings">
          <TabsTab value="account">Account</TabsTab>
          <TabsTab value="password">Password</TabsTab>
        </TabsList>
        <TabsPanel value="account">Manage your profile.</TabsPanel>
        <TabsPanel value="password">Choose a new password.</TabsPanel>
      </Tabs>
    )
  }

  export { Example }
  ```
- Root: `value: T | null` (controlled), `defaultValue` (defaults to the first enabled tab, which never calls `onValueChange`), `onValueChange(value, details)`, `orientation`, `activation` (`"automatic"` selects on arrow focus; `"manual"` needs Enter or Space), `loop`, `hiddenUntilFound`, `controller`.
- TabsTab: `value: string`, `disabled` (stays focusable). TabsPanel: `value: string`, `keepMounted`, `hiddenUntilFound`.
- Data: Tabs and TabsList have `data-orientation` and `data-activation-direction` (`none|left|right|up|down`). TabsTab has `data-selected`, `data-disabled`, `data-has-icon`, `data-orientation`, `data-activation-direction`. TabsPanel has `data-selected`, `data-starting-style`, `data-ending-style`. TabsList has `data-has-icons`. TabsTabIcon has `data-mirror`.
- CSS vars: `--active-tab-top|right|bottom|left|width|height` describe the active tab, for TabsIndicator (see the Indicator section of tabs.md; the exact part they are set on was not confirmed).

### Accordion (plus AccordionItem, AccordionHeader, AccordionTrigger, AccordionPanel)
- Import: `import { Accordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion"`
- Minimal (from docs):
  ```tsx
  import {
    Accordion,
    AccordionHeader,
    AccordionItem,
    AccordionPanel,
    AccordionTrigger,
  } from "@ui-sdk/react/accordion"

  function Example() {
    return (
      <Accordion>
        <AccordionItem value="shipping">
          <AccordionHeader>
            <AccordionTrigger>Shipping</AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel>Orders arrive in five to seven days.</AccordionPanel>
        </AccordionItem>
      </Accordion>
    )
  }

  export { Example }
  ```
- Root: `value: T[]` (open items, always an array), `defaultValue: T[]`, `onValueChange(value, details)`, `multiple`, `collapsible` (lets the open item close when only one may be open), `disabled`, `keepMounted`, `hiddenUntilFound`, `controller`.
- AccordionItem: `value: T` (identifies the item), `disabled`, `onOpenChange(open, details)`, `onOpenChangeComplete(open)`. AccordionTrigger: `disabled`. AccordionPanel: `keepMounted`, `hiddenUntilFound`.
- Data: Accordion has `data-disabled`. AccordionItem, AccordionHeader, AccordionTrigger, AccordionPanel have `data-open`, `data-closed`, `data-disabled`. AccordionPanel also has `data-starting-style` and `data-ending-style`.
- CSS vars: `--accordion-panel-height`, `--accordion-panel-width` (on the panel).

### Progress (ProgressLabel, ProgressValue, ProgressTrack, ProgressIndicator)
- Import: `import { Progress, ProgressIndicator, ProgressLabel, ProgressTrack, ProgressValue } from "@ui-sdk/react/progress"`
- Minimal (from docs):
  ```tsx
  <Progress value={40}>
    <ProgressLabel />
    <ProgressValue />
    <ProgressTrack>
      <ProgressIndicator />
    </ProgressTrack>
  </Progress>
  ```
- Props: `value: number | null` (null means indeterminate: under way, unknown how far), `min`, `max`, `format` (Intl options or function), `locale`, `getValueLabel(value, details)`, `debug`. No uncontrolled default prop is documented.
- Data: every part has `data-indeterminate`, `data-progressing` (below max), `data-complete` (at max).
- CSS var: `--progress-value` (percent between min and max, like `40%`; unset while indeterminate).

### Meter (MeterLabel, MeterValue, MeterTrack, MeterIndicator)
- Import: `import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from "@ui-sdk/react/meter"`
- Minimal: `<Meter value={40}><MeterLabel /><MeterValue /><MeterTrack><MeterIndicator /></MeterTrack></Meter>`
- Props: `value: number` (required), `min`, `max`, `format`, `locale`, `getValueLabel(value, details)`. No uncontrolled prop. No state attributes.
- CSS var: `--meter-value` (percent). The indicator's width is also set.

### Tooltip (TooltipTrigger, TooltipContent, TooltipArrow, TooltipShortcut)
- Import: `import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"`
- Minimal (from docs):
  ```tsx
  import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip"

  function Example() {
    return (
      <Tooltip>
        <TooltipTrigger>Share</TooltipTrigger>
        <TooltipContent>Anyone with the link can view</TooltipContent>
      </Tooltip>
    )
  }

  export { Example }
  ```
- Root: `open`/`defaultOpen`/`onOpenChange`, `delay` (ms), `closeDelay`, `disabled`, `toggleable` (press opens and closes, for touch), `closeOnPress`, `type` (`"description"|"label"`), `shortcut` (hint text, with `TooltipShortcut`), `controller`, `container`.
- Content: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding`, `arrowPadding`, `anchor` (a different element). Tooltips never move focus.
- Positioning: in place, top layer. `container` for shadow roots or iframes.
- Data: TooltipContent and TooltipArrow have `data-open`, `data-closed`, `data-side`, `data-align`, `data-starting-style`, `data-ending-style`. TooltipArrow also has `data-arrow-clamped`.
- CSS vars: `--anchor-width`, `--anchor-height`, `--available-width`, `--available-height`, `--transform-origin`, `--arrow-offset`.

### Toast (ToastRegion, Toast, ToastTitle, ToastDescription, ToastAction, ToastClose)
- Import: `import { Toast, ToastAction, ToastClose, ToastDescription, ToastRegion, ToastTitle, toast, createToaster } from "@ui-sdk/react/toast"`
- Minimal (from docs):
  ```tsx
  import {
    Toast,
    ToastDescription,
    ToastRegion,
    ToastTitle,
    toast,
  } from "@ui-sdk/react/toast"

  function Example() {
    return (
      <>
        <button
          type="button"
          onClick={() =>
            toast("Event created", { description: "Friday at 10:00 AM" })
          }
        >
          Create Event
        </button>
        <ToastRegion>
          {() => (
            <Toast>
              <ToastTitle />
              <ToastDescription />
            </Toast>
          )}
        </ToastRegion>
      </>
    )
  }

  export { Example }
  ```
- Imperative: `toast(title, options?)`, `toast.success`, `toast.info`, `toast.warning`, `toast.error`, `toast.promise(fn, { loading, success, error })` (error can be an object with `title`, `description`, `action`). A separate queue is `createToaster()`, passed as `ToastRegion toaster={...}`. Dismiss with `toast.dismiss()`.
- Options: `id` (reuses a toast), `description`, `type`, `duration` (ms; `Infinity` keeps it), `priority` (`"polite"|"assertive"`), `action: { label, onAction, href?, dismiss? }`, `cancel: { label, onCancel }`, `dismissible`, `data`, `onDismiss({ reason })`.
- ToastRegion: `toaster`, `side` (`bottom|top`), `align` (`center|end|start`), `maxVisible`, `expanded`, `shortcut` (for example `"F6"`), `pendingAnnouncement`, `debug`. Children are a render function `(item) => <Toast>...`.
- Data: region has `data-side`, `data-align`, `data-expanded`, `data-keyboard`. Toast has `data-type` (`default|success|error|info|warning|loading`), `data-front`, `data-expanded`, `data-starting-style`, `data-ending-style`. ToastAction has `data-pending`.
- CSS vars: `--toast-index` (0 for newest), `--toast-offset`, `--toast-height`, `--toast-front-height`, `--toast-stack-height`, `--toast-count`, `--toast-swipe-x`, `--toast-swipe-y`, `--keyboard-inset`, `--visual-viewport-*`.
- Setup note: popups.md says to mount `<OverlayHost />` (from `@ui-sdk/react/overlays`) once near the root, then call `toast()` from handlers. The toast page's own examples do not show it. See gaps.

### Dialog (DialogTrigger, DialogBackdrop, DialogContent, DialogTitle, DialogDescription, DialogClose, DialogShortcut)
- Import: `import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@ui-sdk/react/dialog"`
- Minimal (from docs):
  ```tsx
  import {
    Dialog,
    DialogBackdrop,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogTitle,
    DialogTrigger,
  } from "@ui-sdk/react/dialog"

  function Example() {
    return (
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogBackdrop />
        <DialogContent>
          <DialogTitle>Project details</DialogTitle>
          <DialogDescription>
            Review the details before continuing.
          </DialogDescription>
          <DialogClose>Close</DialogClose>
        </DialogContent>
      </Dialog>
    )
  }

  export { Example }
  ```
- Root: `open`/`defaultOpen`/`onOpenChange(open, details)`, `onOpenChangeComplete`, `modal` (`true|"trap-focus"|false`; `true` makes the rest inert and locks scroll), `closeOnOutsidePress`, `dismissible`, `onDismissAttempt(details)`, `presentation` (`"dialog"|"sheet"`, or auto), `container`, `persistentElements`, `pendingAnnouncement`, `onPayloadChange`, `controller`. Trigger: `disabled`, `focusableWhenDisabled`, `payload`, `shortcut` (for example `"mod+k"`).
- Positioning: in place, top layer, modal by default; no portal. Focus moves into the dialog when it mounts. Non-modal dialogs stay open on focus loss.
- Data: trigger, backdrop and content have `data-open`, `data-closed`. Backdrop and content have `data-starting-style` and `data-ending-style`. Content has `data-presentation` (`dialog|sheet`) and `data-keyboard`. DialogClose has `data-pending`.
- CSS vars: `--dialog-stack`, `--drawer-progress|dim|expand|stack`, `--sheet-backdrop`, `--keyboard-inset`, `--visual-viewport-*`.

### AlertDialog (AlertDialogTrigger, AlertDialogBackdrop, AlertDialogContent, AlertDialogTitle, AlertDialogDescription, AlertDialogClose)
- Import: `import { AlertDialog, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from "@ui-sdk/react/alert-dialog"`. Also `confirm` and `createConfirm`.
- Minimal (from docs):
  ```tsx
  import {
    AlertDialog,
    AlertDialogClose,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogTitle,
    AlertDialogTrigger,
  } from "@ui-sdk/react/alert-dialog"

  function Example() {
    return (
      <AlertDialog>
        <AlertDialogTrigger>Delete Project</AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogTitle>Delete this project?</AlertDialogTitle>
          <AlertDialogDescription>
            The project and its files will be deleted for everyone.
          </AlertDialogDescription>
          <AlertDialogClose>Cancel</AlertDialogClose>
          <AlertDialogClose value="confirm">Delete</AlertDialogClose>
        </AlertDialogContent>
      </AlertDialog>
    )
  }

  export { Example }
  ```
- Imperative: `confirm({ title, description?, confirmLabel?, cancelLabel? })` returns `Promise<boolean>`. It needs `<OverlayHost />` from `@ui-sdk/react/overlays` somewhere in the tree. Typed version: `createConfirm<Payload>()`, rendered with `<AlertDialog controller={confirm.controller}>` and `<AlertDialogBackdrop />`, `<AlertDialogContent>`.
- Focus: an alert dialog tries its first Close part, and `initialFocus` can override it.
- Data: as Dialog. CSS vars: `--dialog-stack`, `--keyboard-inset`, `--visual-viewport-*`.

### Calendar (CalendarPrevious, CalendarHeading, CalendarNext, CalendarMonthSelect, CalendarYearSelect, CalendarGrid, CalendarWeekdays, CalendarWeekday, CalendarWeeks, CalendarDay)
- Import: `import { Calendar, CalendarDay, CalendarGrid, CalendarHeading, CalendarNext, CalendarPrevious, CalendarWeekday, CalendarWeekdays, CalendarWeeks } from "@ui-sdk/react/calendar"`
- Minimal (from docs):
  ```tsx
  import {
    Calendar,
    CalendarDay,
    CalendarGrid,
    CalendarHeading,
    CalendarNext,
    CalendarPrevious,
    CalendarWeekday,
    CalendarWeekdays,
    CalendarWeeks,
  } from "@ui-sdk/react/calendar"

  function Example() {
    return (
      <Calendar defaultValue="2026-10-16">
        <CalendarPrevious />
        <CalendarHeading />
        <CalendarNext />
        <CalendarGrid>
          <CalendarWeekdays>
            {(index) => <CalendarWeekday index={index} />}
          </CalendarWeekdays>
          <CalendarWeeks>
            {(cell) => <CalendarDay value={cell.date} />}
          </CalendarWeeks>
        </CalendarGrid>
      </Calendar>
    )
  }

  export { Example }
  ```
- Values (ISO strings, no time zone, no library needed): `mode="single"` (default) uses `"2026-10-16"` or `null`. `mode="multiple"` uses a sorted array of strings. `mode="range"` uses `[start, end]` or `null`. A value of the wrong shape for its mode counts as no selection.
- Props: `mode`, `value`/`defaultValue`, `onValueChange(value, details)`, `month`/`defaultMonth` (`"2026-10"`), `onMonthChange`, `min`, `max`, `unavailable` (ISO dates, `{ from, to }`, or matchers), `disabled`, `readOnly`, `deselectable` (single mode), `months` (how many side by side), `pageBy` (`"month"|"page"`), `locale`, `weekStartsOn` (0 = Sunday), `weekdayFormat` and `monthFormat` (`long|narrow|short`), `onFocusedChange`.
- Data: Calendar has `data-mode` (`single|multiple|range`), `data-readonly`, `data-disabled`. CalendarDay has `data-value` (ISO), `data-selected`, `data-today`, `data-disabled`, `data-unavailable`, `data-outside`, `data-range-start` and more. Also `aria-current="date"` on today.
- No CSS custom properties documented.

### DatePicker (DatePickerInput, DatePickerTrigger, DatePickerContent, DatePickerHint, DatePickerClear, DatePickerPreset)
- Import: `import { DatePicker, DatePickerContent, DatePickerHint, DatePickerInput, DatePickerTrigger } from "@ui-sdk/react/date-picker"`, plus `import type { DatePickerValue } from "@ui-sdk/react/date-picker"`
- Minimal (from docs):
  ```tsx
  import {
    DatePicker,
    DatePickerContent,
    DatePickerHint,
    DatePickerInput,
    DatePickerTrigger,
  } from "@ui-sdk/react/date-picker"

  function Example() {
    return (
      <DatePicker defaultValue="2026-10-16">
        <DatePickerInput aria-label="Due date" />
        <DatePickerTrigger>Choose date</DatePickerTrigger>
        <DatePickerHint />
        <DatePickerContent />
      </DatePicker>
    )
  }

  export { Example }
  ```
- Values: `DatePickerValue` is an ISO string `"2026-10-16"`, `[start, end]` in `mode="range"`, or `null`. No `Date` object. Typing in the input is parsed.
- Props: `mode` (`single|range`), `value`/`defaultValue`, `onValueChange`, `month`/`defaultMonth`, `min`, `max`, `unavailable`, `months`, `pageBy`, `locale`, `weekStartsOn`, `disabled`, `readOnly`, `open`/`defaultOpen`/`onOpenChange`. DatePickerContent: `side`, `align`, `sideOffset`, `alignOffset`, `collisionPadding`, `arrowPadding`, `anchor` (for example the field wrapper), `container`, `keepMounted`, `finalFocus`.
- Positioning: `DatePickerContent` opens below the input by default. Use `side`, `align`, offsets, `anchor`, or `container`. In place, top layer.
- Data: DatePicker has `data-mode`, `data-open`, `data-closed`, `data-readonly`, `data-disabled`, `data-invalid` (text is not a date, or the date cannot be picked). DatePickerInput has `data-disabled`, `data-invalid`. DatePickerTrigger has `data-open`, `data-closed`, `data-disabled`. DatePickerContent has `data-open`, `data-closed`, `data-presentation`, `data-side`, `data-align`, `data-starting-style`, `data-ending-style`. DatePickerClear has `data-empty`.
- CSS vars: same popup set as Select (`--anchor-width`, `--available-height`, and so on).

### ColorPicker (ColorPickerArea, ColorPickerAreaThumb, ColorPickerSlider, ColorPickerSliderThumb, ColorPickerInput, ColorPickerChannelInput, ColorPickerSwatch, ColorPickerSwatches, ColorPickerSwatchItem, ColorPickerEyeDropper)
- Import: `import { ColorPicker, ColorPickerArea, ColorPickerAreaThumb, ColorPickerInput, ColorPickerSlider, ColorPickerSliderThumb } from "@ui-sdk/react/color-picker"`
- Minimal (from docs, `"use client"` file):
  ```tsx
  "use client"

  import {
    ColorPicker,
    ColorPickerArea,
    ColorPickerAreaThumb,
    ColorPickerInput,
    ColorPickerSlider,
    ColorPickerSliderThumb,
  } from "@ui-sdk/react/color-picker"

  function BrandColor() {
    return (
      <ColorPicker aria-label="Brand color" defaultValue="#0ea5e9">
        <ColorPickerArea>
          <ColorPickerAreaThumb />
        </ColorPickerArea>
        <ColorPickerSlider channel="hue">
          <ColorPickerSliderThumb />
        </ColorPickerSlider>
        <ColorPickerInput aria-label="Hex" />
      </ColorPicker>
    )
  }

  export { BrandColor }
  ```
- Value: a CSS color string, such as `"#0ea5e9"` or `"oklch(0.62 0.19 259)"`. No color object. Props: `value`/`defaultValue`, `onValueChange(value, details)`, `onValueCommit`, `space` (`hsv` area = saturation/brightness, slider = hue; `hsl`; `srgb`; an OKLCH space; decides channels and what the value is written as), `format` (`"hex"` or a CSS space name such as `"oklch"`), `gamut`, `disabled`, `readOnly`, `required`, `name`, `form`, `controller`.
- Popover variant: the docs wrap the picker in `Popover`, `PopoverTrigger` and `PopoverContent` from `@ui-sdk/react/popover`. The picker renders in place (top layer), not in a portal.
- Data: ColorPicker and its parts have `data-disabled`, `data-readonly`, `data-required`, `data-out-of-gamut`. ColorPickerAreaThumb has `data-area-thumb`. ColorPickerSlider has `data-orientation`, `data-channel`.
- CSS vars: `--color-picker-color` (current color), `--color-area-background`, `--color-slider-background`, `--color-slider-thumb-position`, `--area-x`, `--area-y`.

### OTPInput (OTPInputGroup, OTPInputSlot, OTPInputSeparator)
- Import: `import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input"`
- Minimal (from docs):
  ```tsx
  import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input"

  function Example() {
    return (
      <OTPInput maxLength={4} aria-label="Verification code">
        <OTPInputGroup>
          <OTPInputSlot index={0} />
          <OTPInputSlot index={1} />
          <OTPInputSlot index={2} />
          <OTPInputSlot index={3} />
        </OTPInputGroup>
      </OTPInput>
    )
  }

  export { Example }
  ```
- Value: a string (the code). Props: `value` (controlled), `defaultValue`, `onValueChange(value, details)`, `onValueCommit`, `maxLength`, `pattern` (`"digits"|"letters"|"alphanumeric"` or a regex), `inputMode`, `textAlign`, `autoComplete` (use `"one-time-code"`), `disabled`, `readOnly`, `required`, `name`.
- Data: OTPInput and OTPInputGroup have `data-complete`, `data-filled`, `data-disabled`, `data-focused`. OTPInputSlot has `data-filled`, `data-disabled`, `data-active`, `data-fake-caret` (draw a blinking caret on the active empty slot).

### Rating (RatingItem)
- Import: `import { Rating, RatingItem } from "@ui-sdk/react/rating"`
- Minimal (from docs):
  ```tsx
  import { Rating, RatingItem } from "@ui-sdk/react/rating"
  import { StarIcon } from "lucide-react"

  function Example() {
    return (
      <Rating aria-label="Rating" defaultValue={3}>
        <RatingItem>
          <StarIcon aria-hidden="true" />
        </RatingItem>
      </Rating>
    )
  }

  export { Example }
  ```
- Value: `number | null` (`null` = no score). `value`/`defaultValue`, `onValueChange(value, details)`, `max` (star count), `step` (`0.5` gives half stars), `deselectable`, `readOnly` (shows a score that cannot be changed), `disabled`, `required`, `name`, `getValueLabel`.
- Data: Rating has `data-required`, `data-readonly`, `data-disabled`. RatingItem has `data-filled` (whole star), `data-partial` (partly covered star), `data-checked` (the star the score ends in), `data-highlighted` (hover preview).
- CSS var: `--rating-fill` (0 to 1, on RatingItem). Use it for half stars, for example a gradient mask at `calc(var(--rating-fill) * 100%)`.

### SegmentedControl (SegmentedControlItem, SegmentedControlIndicator)
- Import: `import { SegmentedControl, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control"`
- Minimal (from docs):
  ```tsx
  import {
    SegmentedControl,
    SegmentedControlIndicator,
    SegmentedControlItem,
  } from "@ui-sdk/react/segmented-control"

  function Example() {
    return (
      <SegmentedControl aria-label="View" defaultValue="list">
        <SegmentedControlIndicator />
        <SegmentedControlItem value="list">List</SegmentedControlItem>
        <SegmentedControlItem value="grid">Grid</SegmentedControlItem>
      </SegmentedControl>
    )
  }

  export { Example }
  ```
- Value: `T | null`. Props: `value`/`defaultValue`, `onValueChange(value, details)`, `disabled`, `readOnly`, `required`, `name`, `form`, `loop`, `orientation`. Item: `value`.
- Data: control has `data-orientation`, `data-readonly`, `data-required`, `data-disabled`. Item has `data-checked`, `data-disabled`.
- CSS vars: `--segmented-control-indicator-top|right|bottom|left|width|height` (for the indicator to follow the checked item).

### Toolbar (ToolbarButton, ToolbarLink, ToolbarInput, ToolbarGroup, ToolbarSeparator)
- Import: `import { Toolbar, ToolbarButton, ToolbarSeparator } from "@ui-sdk/react/toolbar"`
- Minimal (from docs):
  ```tsx
  import { Toolbar, ToolbarButton, ToolbarSeparator } from "@ui-sdk/react/toolbar"

  function Example() {
    return (
      <Toolbar aria-label="Formatting">
        <ToolbarButton>Undo</ToolbarButton>
        <ToolbarButton>Redo</ToolbarButton>
        <ToolbarSeparator />
        <ToolbarButton>Insert Link</ToolbarButton>
      </Toolbar>
    )
  }

  export { Example }
  ```
- Props: `orientation`, `loop`, `disabled` (items stay focusable with `aria-disabled`), `controller` (`createToolbarController()`, which has `focus()`), `debug`. Items can be `ToggleGroup`, `Toggle`, `Menu`, `Select`, `Field`, `NumberInput` and `Link`, per the docs' Toolbar sections.
- Data: Toolbar and items have `data-orientation`, `data-disabled`. ToolbarSeparator has `data-orientation` (its own line direction).

### Combobox (ComboboxLabel, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, and more)
- Import: `import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList } from "@ui-sdk/react/combobox"`
- Minimal (from docs):
  ```tsx
  import {
    Combobox,
    ComboboxContent,
    ComboboxInput,
    ComboboxItem,
    ComboboxLabel,
    ComboboxList,
  } from "@ui-sdk/react/combobox"

  function Example() {
    return (
      <Combobox>
        <ComboboxLabel>Fruit</ComboboxLabel>
        <ComboboxInput placeholder="Search fruits…" />
        <ComboboxContent>
          <ComboboxList>
            <ComboboxItem value="apple">Apple</ComboboxItem>
            <ComboboxItem value="banana">Banana</ComboboxItem>
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    )
  }

  export { Example }
  ```
- Items as data (from docs): `items={[{ value: "apple", label: "Apple" }, { value: "cherry", label: "Cherry", keywords: ["red"] }, { type: "group", label: "Citrus", items: [{ value: "lemon", label: "Lemon" }] }]}`. Pass `items` when you need the whole collection (recent items, server results, virtualization).
- Props: `query`/`defaultQuery`/`onQueryChange` (the input text; choosing an item sets it to the label), `open`/`defaultOpen`/`onOpenChange`, `multiple`, `maxSelected`, `items`, `modal`, `presentation`, `container`, `controller`. `ComboboxContent` takes `anchor`, `side`, `align`, `sideOffset`, and so on. The value props (`value`/`defaultValue`/`onValueChange`) are not in the sections I read; check combobox.md API Reference.
- Data: root has `data-disabled`, `data-readonly`, `data-required`, `data-closed`, `data-open`.
- CSS vars: `--anchor-width` (follows input or chips), `--anchor-height`, `--available-width`, `--available-height` (not inherited).
- Popup: in place, top layer. `container` when its DOM must sit inside a shadow root or iframe.

### Command (CommandInput, CommandList, CommandItem, CommandGroup, CommandEmpty, CommandStatus, CommandPage, CommandItemText, CommandItemIcon, CommandShortcut)
- Import: `import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@ui-sdk/react/command"`
- Minimal (from docs):
  ```tsx
  import {
    Command,
    CommandEmpty,
    CommandInput,
    CommandItem,
    CommandList,
  } from "@ui-sdk/react/command"

  function Example() {
    return (
      <Command>
        <CommandInput aria-label="Search commands" />
        <CommandEmpty>No commands found.</CommandEmpty>
        <CommandList>
          <CommandItem value="new-file">New file</CommandItem>
          <CommandItem value="new-folder">New folder</CommandItem>
        </CommandList>
      </Command>
    )
  }

  export { Example }
  ```
- Props: `value`/`defaultValue` (highlighted command, `null` for none), `onValueChange`, `query`/`defaultQuery`/`onQueryChange`, `pages`/`defaultPages` (a stack of pages), `onPagesChange`, `onAction(value, details)` (runs when a command runs; may return a Promise), `controller`. `CommandItem` takes `value` (string) and `onSelect`. A Dialog variant is in docs ("Dialog" section).
- Data: CommandItem has `data-highlighted`, `data-disabled`, `data-pending` (while its Promise runs), `data-has-icon`. The list and root have `data-loading` and `data-has-icons`.
- No CSS vars.

### NumberInput (NumberInputControl, NumberInputIncrement, NumberInputDecrement, NumberInputGroup, NumberInputScrubArea, NumberInputScrubAreaCursor)
- Import: `import { NumberInput, NumberInputControl, NumberInputDecrement, NumberInputGroup, NumberInputIncrement } from "@ui-sdk/react/number-input"`
- Minimal (from docs):
  ```tsx
  import {
    NumberInput,
    NumberInputGroup,
    NumberInputControl,
    NumberInputDecrement,
    NumberInputIncrement,
  } from "@ui-sdk/react/number-input"

  function Example() {
    return (
      <NumberInput defaultValue={1} min={0}>
        <NumberInputGroup>
          <NumberInputDecrement aria-label="Decrease">−</NumberInputDecrement>
          <NumberInputControl aria-label="Quantity" />
          <NumberInputIncrement aria-label="Increase">+</NumberInputIncrement>
        </NumberInputGroup>
      </NumberInput>
    )
  }

  export { Example }
  ```
- Value: `number | null` (`null` for an empty field). `value`/`defaultValue`, `onValueChange(value, details)`, `onValueCommit` (fires on commit). `min` and `max` clamp typed values when committed. `step` (commits snap to steps from `min`, or from 0), `largeStep` (Page Up/Down, Shift+arrow, buttons, wheel, scrub), `smallStep` (Alt/Option+arrow, wheel, scrub), `format` (`Intl.NumberFormatOptions`), `locale`, `disabled`, `readOnly`, `required`, `name`, `form`, `controller`.
- Data: NumberInput has `data-disabled`, `data-readonly`, `data-required`, `data-scrubbing` (while a drag on the scrub area changes the value). Parts carry `data-disabled` and `data-readonly`.
- Scrub: `NumberInputScrubArea` lets a drag change the value, with `NumberInputScrubAreaCursor` for the cursor.

### TokenInput (TokenInputEditor, TokenInputToken, TokenInputTokenRemove)
- Import: `import { TokenInput, TokenInputEditor, type TokenInputValue } from "@ui-sdk/react/token-input"`
- Minimal (from docs):
  ```tsx
  import {
    TokenInput,
    TokenInputEditor,
    type TokenInputValue,
  } from "@ui-sdk/react/token-input"

  const draft: TokenInputValue = [
    "Explain ",
    { type: "file", value: "src/routes.ts", label: "routes.ts" },
  ]

  function Example() {
    return (
      <TokenInput defaultValue={draft}>
        <TokenInputEditor aria-label="Prompt" />
      </TokenInput>
    )
  }

  export { Example }
  ```
- Value: `TokenInputValue` is an array of plain strings and token objects, `{ type, value, label }`. Mention tokens come from `@ui-sdk/react/trigger-menu` (see its page).
- Props: `value`/`defaultValue`, `onValueChange(value, details)`, `onSubmit(value, details)`, `submitShortcut` (`"enter"` with Shift+Enter for a newline, or `"mod+enter"`), `tokenDeletion` (`"whole"` removes a whole token on Backspace), `copy` (`"codec"|"label"`), `codec` (`TokenCodec` for clipboard and forms), `getTokenDescription(token)`, `history` (undo options).
- Data: TokenInputEditor has `data-empty`, `data-disabled`, `data-readonly`. TokenInputToken and its host have `data-token-type` (`file`, `mention`) and `data-pending`.

### Tree (TreeGroup, TreeItem, TreeItemLabel, TreeItemIndicator, TreeItemCheckbox)
- Import: `import { Tree, TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from "@ui-sdk/react/tree"`
- Minimal (from docs):
  ```tsx
  import {
    Tree,
    TreeGroup,
    TreeItem,
    TreeItemIndicator,
    TreeItemLabel,
  } from "@ui-sdk/react/tree"

  function Example() {
    return (
      <Tree aria-label="Project files">
        <TreeItem value="src">
          <TreeItemLabel>
            <TreeItemIndicator>›</TreeItemIndicator>
            src
          </TreeItemLabel>
          <TreeGroup>
            <TreeItem value="src/index.ts">
              <TreeItemLabel>index.ts</TreeItemLabel>
            </TreeItem>
          </TreeGroup>
        </TreeItem>
        <TreeItem value="package.json">
          <TreeItemLabel>package.json</TreeItemLabel>
        </TreeItem>
      </Tree>
    )
  }

  export { Example }
  ```
- Data as items: `items: TreeItemData[]` (each has `value`, `label`, and `children` for a branch), or `paths: string[]` (for example `["src/index.ts", "README.md"]`).
- Props: `mode` (how many items can be selected), `value` (`null` for none)/`defaultValue`, `onValueChange`, `activation` (`automatic|manual`), `expanded`/`defaultExpanded` (string array of branch values), `onExpandedChange`, `current` (the page for `data-current`), `onHighlight(index)` (for virtualization), `controller`.
- Data: TreeItem has `data-level` (1 is top), `data-branch`, `data-expanded`, `data-indeterminate` (with `checkable`), `data-selected`, `data-current`. TreeItemLabel has the same plus `data-disabled`, `data-loading`, `data-failed`, `data-pending`.
- CSS vars: `--tree-level` (set on each item, for indenting flat rows), `--tree-group-height` (on TreeGroup, for height animation).

### Input (InputGroup, InputClear)
- Import: `import { Input, InputClear, InputGroup } from "@ui-sdk/react/input"`
- Minimal (from docs):
  ```tsx
  import { Input, InputClear, InputGroup } from "@ui-sdk/react/input"

  function Example() {
    return (
      <InputGroup>
        <Input type="search" aria-label="Search" />
        <InputClear aria-label="Clear search" />
      </InputGroup>
    )
  }

  export { Example }
  ```
- Props: `value`/`defaultValue`, `onValueChange(value, details)`, `disabled`, `readOnly`, `required`, `controller` (`createInputController()`), `debug`. Pair with `Field`/`FieldLabel`/`FieldDescription` from `@ui-sdk/react/field` for the label.
- Data: `data-filled`, `data-disabled`, `data-readonly`, `data-required`. InputGroup's child gets `data-filled` while it holds text.

### Separator
- Import: `import { Separator } from "@ui-sdk/react/separator"`
- Minimal (from docs):
  ```tsx
  import { Separator } from "@ui-sdk/react/separator"

  function Profile() {
    return (
      <section>
        <h2>Hollis Grant</h2>
        <Separator />
        <p>Designs the billing and onboarding flows.</p>
      </section>
    )
  }

  export { Profile }
  ```
- Props: `orientation` (`horizontal|vertical`), `decorative` (`role="none"`, hidden from assistive tech), `debug`.
- Data: `data-orientation`.

### Collapsible (CollapsibleTrigger, CollapsiblePanel)
- Import: `import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "@ui-sdk/react/collapsible"`
- Minimal (from docs):
  ```tsx
  import {
    Collapsible,
    CollapsiblePanel,
    CollapsibleTrigger,
  } from "@ui-sdk/react/collapsible"

  function Example() {
    return (
      <Collapsible>
        <CollapsibleTrigger>Order details</CollapsibleTrigger>
        <CollapsiblePanel>2 × Linen shirt</CollapsiblePanel>
      </Collapsible>
    )
  }

  export { Example }
  ```
- Props: `open`/`defaultOpen`/`onOpenChange(open, details)`, `onOpenChangeComplete`, `disabled`, `keepMounted`, `hiddenUntilFound`, `controller` (`createCollapsibleController()`).
- Data: `data-open`, `data-closed`, `data-disabled`.
- CSS vars: `--collapsible-panel-height`, `--collapsible-panel-width` (on the panel, for animating).

### Resizable (ResizablePanel, ResizableHandle)
- Import: `import { Resizable, ResizableHandle, ResizablePanel } from "@ui-sdk/react/resizable"`
- Minimal (from docs, `"use client"` file):
  ```tsx
  "use client"

  import {
    Resizable,
    ResizableHandle,
    ResizablePanel,
  } from "@ui-sdk/react/resizable"

  function Example() {
    return (
      <Resizable>
        <ResizablePanel defaultSize={30}>Files</ResizablePanel>
        <ResizableHandle aria-label="Resize files" />
        <ResizablePanel>Editor</ResizablePanel>
      </Resizable>
    )
  }

  export { Example }
  ```
- Layout: `layout: number[]` (percent per panel, in order, like `[25, 75]`), `defaultLayout` (uncontrolled; panels' `defaultSize` is what the server renders), `onLayoutChange(layout, details)` (during drag), `onLayoutCommit(layout, details)` (once per interaction). `orientation` (`horizontal|vertical`), `disabled`, `step` (percent per arrow key), `largeStep`, `autoSaveId` (saves the layout and restores it on the next visit, using storage). ResizablePanel also takes `defaultSize`, and collapsible settings are in the Collapsible section.
- Data: `data-orientation`, `data-disabled`, `data-dragging` on group and handles. `data-collapsed` on a collapsed panel.
- CSS var: `--resizable-panel-size` (on each panel, percent, updated every drag frame).

### TimeInput
- Import: `import { TimeInput } from "@ui-sdk/react/time-input"`
- Minimal (from docs):
  ```tsx
  import { Field, FieldLabel } from "@ui-sdk/react/field"
  import { TimeInput } from "@ui-sdk/react/time-input"

  function Example() {
    return (
      <Field>
        <FieldLabel>Meeting time</FieldLabel>
        <TimeInput defaultValue="09:30" />
      </Field>
    )
  }

  export { Example }
  ```
- Value: a string, `"HH:MM"` (for example `"14:30"`), or `"HH:MM:SS"` when seconds are shown, or `null`. Props: `value`/`defaultValue` (go back on form reset), `onValueChange(value, details)`, `granularity`, `hourCycle` (12 or 24; defaults to the locale), `min` and `max` (`"09:00"`, `"17:30"`; outside them is invalid), `locale`, `disabled`, `readOnly`, `required`, `name`.
- Data: `data-disabled`, `data-readonly`, `data-required`, `data-invalid` (outside min/max), `data-empty` (every segment empty). The docs list a TimeInputSegment part.

### Pagination (PaginationList, PaginationItem, PaginationLink, PaginationPrevious, PaginationNext, PaginationFirst, PaginationLast, PaginationEllipsis)
- Import: `import { Pagination, PaginationEllipsis, PaginationItem, PaginationLink, PaginationList, PaginationNext, PaginationPrevious } from "@ui-sdk/react/pagination"`
- Minimal (from docs, `"use client"` file):
  ```tsx
  "use client"

  import {
    Pagination,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationList,
    PaginationNext,
    PaginationPrevious,
  } from "@ui-sdk/react/pagination"

  function PageNavigation() {
    return (
      <Pagination aria-label="Pagination" pageCount={10}>
        <PaginationList>
          {({ items }) => (
            <>
              <PaginationItem>
                <PaginationPrevious>Previous</PaginationPrevious>
              </PaginationItem>
              {items.map((item) => (
                <PaginationItem key={item}>
                  {typeof item === "number" ? (
                    <PaginationLink page={item} />
                  ) : (
                    <PaginationEllipsis />
                  )}
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext>Next</PaginationNext>
              </PaginationItem>
            </>
          )}
        </PaginationList>
      </Pagination>
    )
  }

  export { PageNavigation }
  ```
- Props: `page`/`defaultPage` (1-based), `onPageChange(page, details)`, `pageCount` (or `total` with `pageSize`), `siblings` (pages on each side of current), `boundaries` (pages always shown at each end), `getHref(page)` (makes parts links).
- Data: PaginationLink has `data-current` (with `aria-current="page"`). Previous, Next, First and Last have `data-disabled` at the ends (they stay focusable with `aria-disabled`).
- No CSS vars.

---

## 2. Gotchas (top 10)

1. No root import. `import ... from "@ui-sdk/react"` is not a valid path. Import each part from its own entry (`/select`, `/dialog`, and so on). Parts of one component share an entry.
2. Nothing is styled. Without `@ui-sdk/core/web.css` you get bare HTML. With Tailwind, `@layer ui-sdk;` must come before `@import "tailwindcss"`, and web.css goes in with `layer(components)`. Hidden closed popups need the `hidden` rule above on non-Tailwind setups.
3. Popups render in place in the top layer, with no Portal. Their events bubble to ancestors, so do not put them inside clickable cards or links. Use `container` for shadow roots, iframes and stacking contexts, and `anchor` to position against something else. Menu, Select, Combobox and Date Picker content need their own border, padding and background unless web.css is loaded.
4. Null versus array: Select, Tabs, RadioGroup, SegmentedControl, Rating and Command use `null` for "nothing". Accordion and ToggleGroup always use arrays. A multiple Select or Combobox uses arrays. Passing `[]` to a single-value Select is the wrong shape.
5. Dates are strings, not `Date`. Calendar and DatePicker use ISO `"YYYY-MM-DD"`. Range mode uses `[start, end]`. Calendar multiple uses a sorted string array. A value of the wrong shape counts as no selection. Time uses `"HH:MM"` or `"HH:MM:SS"`. Color uses a CSS color string.
6. Controlled changes are requests. `onValueChange`/`onOpenChange` fire before your state updates. If you keep passing the old value, the control stays put. Use `details.cancel()` to stop a change, and `details.reason`/`details.source` to tell a keyboard change from an agent change.
7. Popup content with `data-starting-style` and `data-ending-style` stays mounted for the exit animation. For a closed-but-mounted popup, use `keepMounted`. Tooltip and hover content render closed content with `hidden` before the page hydrates.
8. Next.js: Toggle, Checkbox and other ui-sdk components can render from Server Components because their modules include `"use client"`. Your own state, callbacks or render functions still need `"use client"`. Functions cannot be passed from a Server Component to a client part as props. Use `renderElement` for server wrappers.
9. Toast and confirm need hosts. `toast()` is called from handlers, and `ToastRegion` must be rendered (it takes a render function as children). popups.md says to mount `<OverlayHost />` from `@ui-sdk/react/overlays` once near the root. `confirm()` (alert-dialog) needs `OverlayHost` too. Use `createToaster()` or `createConfirm()` for separate queues. Call `toast.dismiss()` in an effect cleanup when you use one.
10. Progress, Meter and Slider values. Progress `value={null}` means indeterminate, and then `--progress-value` is unset. Meter needs a `value` between `min` and `max`. Slider `value` is a number for one thumb, or an array for a range, and the range `name` submits as `"start/end"`. `onValueChange` fires on every drag step, so save with `onValueCommit`.

Bonus gotchas: a Switch needs its `SwitchThumb` child to animate, and wrap Switch and Checkbox in a `<label>` for the text. `Radio` needs a `value` string on each item. `SelectLabel` names the trigger, but inside a `Field` use `FieldLabel`. `aria-label` is required for an icon-only Toggle or NumberInput control, and for a Rating group (it is a `group`).

---

## 3. Coverage gaps and unclear items

- All 36 requested components exist, with pages and package exports. Nothing is missing. Some names in the request are not separate component names: `time-input` is a single `TimeInput` (the docs list a `TimeInputSegment` data part), `token-input` ships `TokenInput`/`TokenInputEditor`/`TokenInputToken`, and `toast`'s imperative API is `toast`, `toast.success` and so on, not a component.
- Partly unclear or not fully read: Combobox value props (`value`/`defaultValue`/`onValueChange`), Tabs `--active-tab-*` owner element, Toast's `OverlayHost` requirement (the toast page contradicts popups.md), Dialog controller type, DatePicker `DatePickerPreset` and `DatePickerClear` props, the exact Menu sub-part import names beyond `Menu`, `MenuContent`, `MenuItem`, `MenuTrigger` (taken from data-attribute headings), ColorPicker `space` values beyond `hsv`, `hsl`, `srgb` and OKLCH (the OKLCH page was not read), Toolbar item parts beyond `ToolbarButton` and `ToolbarSeparator`, Command `CommandGroup` and `CommandPage` props.
- Props listed in the tables above are the first ~10-14 of each component's API section, not every prop. For the full list, read `node_modules/@ui-sdk/react/docs/components/<name>.md`, section "API Reference", or the `.d.ts` files under `node_modules/@ui-sdk/react/dist/`.
- Not saved to a file: see the first line of this report.
