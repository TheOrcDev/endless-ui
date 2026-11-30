/**
 * Element anchors for cursors and clicks.
 *
 * The same card lays out differently on every screen (width, height, text
 * wrapping), so a position as a fraction of the card drifts — a pointer on a
 * button can land tens of pixels away on someone else's screen. Instead we
 * name the element under the pointer by its path from a stable root (the
 * specimen, or the card for its chrome) plus the position inside that
 * element. Every viewer renders the same spec into the same DOM shape, so the
 * path finds the same element and the cursor lands on the same spot of it.
 *
 * Format: `<root><.childIndex>*~<tagHash>@<x>,<y>`, e.g. `s.0.2.1~k3@5000,2500`.
 * - root: `s` = the card's `.specimen`, `c` = the card itself.
 * - tagHash: short hash of the tag names on the path; if the DOM differs (a
 *   popup open on one screen only), the receiver detects it and falls back to
 *   the card-relative position.
 * - x, y: basis points (0..10000) inside the element.
 */
import { ANCHOR, COORD_MAX, MAX_ANCHOR } from "./protocol";

function tagHash(tags: string[]): string {
  let h = 0x811c9dc5;
  for (const t of tags) {
    for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0;
    h = Math.imul(h ^ 0x2f, 0x01000193) >>> 0;
  }
  return (h % 46_656).toString(36); // ≤ 3 chars
}

const q = (f: number) => Math.max(0, Math.min(COORD_MAX, Math.round(f * COORD_MAX)));

/** Anchor for the point (clientX, clientY) on element `el` inside `card`, or null if it can't be named. */
export function anchorFor(card: Element, el: Element, clientX: number, clientY: number): string | null {
  const specimen = card.querySelector(".specimen");
  const root = specimen && specimen.contains(el) ? specimen : card;
  if (!root.contains(el)) return null;
  const path: number[] = [];
  const tags: string[] = [];
  let node: Element = el;
  while (node !== root) {
    const parent = node.parentElement;
    if (!parent) return null;
    path.push(Array.prototype.indexOf.call(parent.children, node) as number);
    tags.push(node.tagName.toLowerCase());
    node = parent;
  }
  path.reverse();
  tags.reverse();
  const r = el.getBoundingClientRect();
  const x = r.width > 0 ? (clientX - r.left) / r.width : 0;
  const y = r.height > 0 ? (clientY - r.top) / r.height : 0;
  const a = `${root === card ? "c" : "s"}${path.map((i) => `.${i}`).join("")}~${tagHash(tags)}@${q(x)},${q(y)}`;
  return a.length <= MAX_ANCHOR && ANCHOR.test(a) ? a : null;
}

/** Viewport point for an anchor inside `card`, or null when this screen's DOM doesn't match. */
export function resolveAnchor(card: Element, anchor: string): { x: number; y: number } | null {
  const m = /^([cs])((?:\.\d+)*)~([0-9a-z]+)@(\d+),(\d+)$/.exec(anchor);
  if (!m) return null;
  let node: Element | null = m[1] === "s" ? card.querySelector(".specimen") : card;
  if (!node) return null;
  const tags: string[] = [];
  for (const part of m[2] ? m[2].slice(1).split(".") : []) {
    node = node.children[Number(part)] ?? null;
    if (!node) return null;
    tags.push(node.tagName.toLowerCase());
  }
  if (tagHash(tags) !== m[3]) return null;
  const r = node.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null; // hidden here (e.g. Code view)
  return { x: r.left + (Number(m[4]) / COORD_MAX) * r.width, y: r.top + (Number(m[5]) / COORD_MAX) * r.height };
}
