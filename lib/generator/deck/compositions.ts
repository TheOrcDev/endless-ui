/**
 * How a specimen is arranged. Crossed with component × style × subject so two
 * blocks in the same style still look different. `layout` maps onto the
 * Specimen's layout prop; `captions` says whether variant Labels belong.
 */
export interface CompositionEntry {
  id: string;
  name: string;
  brief: string;
  layout: "center" | "row" | "grid";
  captions: boolean;
}

export const COMPOSITIONS: CompositionEntry[] = [
  { id: "states-board", name: "States board", layout: "grid", captions: true, brief: "A tidy board of the component's states side by side (default, active, disabled…), each with a short Label caption, like a design-system page." },
  { id: "product-card", name: "Product moment", layout: "center", captions: false, brief: "One realistic card from a real product (settings, checkout, profile…) where the component does its job in context. No captions." },
  { id: "phone-sheet", name: "Phone sheet", layout: "center", captions: false, brief: "A narrow, tall mobile screen or bottom sheet: a title, a short line of copy and the component stacked like an app screen. No captions." },
  { id: "dashboard-row", name: "Dashboard row", layout: "row", captions: false, brief: "Two or three small widget cards in a row, each using the component differently, like a strip of a dashboard. No captions." },
  { id: "hero-control", name: "Hero control", layout: "center", captions: false, brief: "One oversized, confident instance of the component as the hero, with a big heading and one supporting line. Minimal extras." },
  { id: "game-menu", name: "Game menu", layout: "center", captions: false, brief: "A pause or options menu from a game: a framed panel, a dramatic title, and the component as the menu's controls." },
  { id: "control-panel", name: "Control panel", layout: "grid", captions: false, brief: "A machine or room control panel: a grid of small labelled modules, each built with the component." },
  { id: "comparison", name: "Before / after", layout: "row", captions: true, brief: "Two cards side by side comparing two variants or sizes (e.g. 'Compact' vs 'Comfortable'), each with a Label caption." },
  { id: "form-step", name: "Form step", layout: "center", captions: false, brief: "One step of a multi-step flow (signup, booking, checkout): a Stepper or heading, the component as the step's fields, and a primary action." },
  { id: "toolbar-canvas", name: "Toolbar over canvas", layout: "center", captions: false, brief: "An editor or creative tool: a wide card standing in for a canvas, with the component as its floating toolbar or inspector." },
  { id: "notification-stack", name: "Stack", layout: "center", captions: false, brief: "A vertical stack of 3–4 compact rows or cards (like notifications or list items), each showing the component in a different state." },
  { id: "ticket", name: "Ticket / receipt", layout: "center", captions: false, brief: "A narrow ticket, pass or receipt-shaped card: dense small details, divider lines, and the component worked into it." },
];

export const COMPOSITION_BY_ID = new Map(COMPOSITIONS.map((c) => [c.id, c]));
