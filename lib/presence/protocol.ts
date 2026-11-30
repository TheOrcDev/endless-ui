/**
 * Wire format for the presence socket (cursors, clicks, drag previews,
 * who's online). Compact JSON with one-letter keys. Every inbound message
 * is parsed strictly; anything unexpected is dropped.
 *
 * Positions are sent two ways: relative to the card (basis points,
 * 0..10000) as a fallback, and as an element anchor (lib/presence/anchor.ts:
 * the element under the pointer and the spot inside it), which lands on the
 * same control on every screen even though cards lay out differently.
 */
import { PUBLIC_ID } from "./identity";

export const COORD_MAX = 10_000;
export const MAX_INTEREST = 40;
export const ELEMENT_KEY = /^[\w.:-]{1,64}$/;
export const STATE_KEY = /^(value|checked|page|pressed\.\d{1,2})$/;
/** Element anchor: `<s|c><.index>*~<tagHash>@<x>,<y>` (see anchor.ts). */
export const ANCHOR = /^[cs](\.\d{1,3}){0,40}~[0-9a-z]{1,7}@\d{1,5},\d{1,5}$/;
export const MAX_ANCHOR = 200;
const isAnchor = (a: unknown): a is string => typeof a === "string" && a.length <= MAX_ANCHOR && ANCHOR.test(a);

// ---- client → server ------------------------------------------------------

export type ClientMsg =
  /** Cursor moved over card `b` (b = 0: cursor left every card); `a` = element anchor. */
  | { t: "c"; b: number; x: number; y: number; a?: string }
  /** Pointer pressed at a point on card `b` (a click ripple for everyone). */
  | { t: "d"; b: number; x: number; y: number; a?: string }
  /** The cards this tab can currently see; only their cursors are forwarded. */
  | { t: "v"; ids: number[] }
  /** Mid-drag value of a control (not persisted; the commit goes to /api/state). */
  | { t: "g"; b: number; e: string; k: string; v: number | string };

const isBlockId = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 2 ** 53;
const isCoord = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= COORD_MAX;

export function parseClientMsg(raw: string): ClientMsg | null {
  if (raw.length > 1024) return null;
  let m: unknown;
  try {
    m = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!m || typeof m !== "object") return null;
  const o = m as Record<string, unknown>;
  switch (o.t) {
    case "c":
      if (o.b === 0) return { t: "c", b: 0, x: 0, y: 0 };
      if (!isBlockId(o.b) || !isCoord(o.x) || !isCoord(o.y)) return null;
      if (o.a !== undefined && !isAnchor(o.a)) return null;
      return o.a ? { t: "c", b: o.b, x: o.x, y: o.y, a: o.a } : { t: "c", b: o.b, x: o.x, y: o.y };
    case "d":
      if (!isBlockId(o.b) || o.b === 0 || !isCoord(o.x) || !isCoord(o.y)) return null;
      if (o.a !== undefined && !isAnchor(o.a)) return null;
      return o.a ? { t: "d", b: o.b, x: o.x, y: o.y, a: o.a } : { t: "d", b: o.b, x: o.x, y: o.y };
    case "v":
      if (!Array.isArray(o.ids) || o.ids.length > MAX_INTEREST || !o.ids.every(isBlockId)) return null;
      return { t: "v", ids: o.ids as number[] };
    case "g": {
      if (!isBlockId(o.b) || o.b === 0) return null;
      if (typeof o.e !== "string" || !ELEMENT_KEY.test(o.e) || typeof o.k !== "string" || !STATE_KEY.test(o.k)) return null;
      const v = o.v;
      const ok = (typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= 1e6) || (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v));
      if (!ok) return null;
      return { t: "g", b: o.b, e: o.e, k: o.k, v: v as number | string };
    }
    default:
      return null;
  }
}

// ---- server → client ------------------------------------------------------

/** [publicId, blockId, x, y, anchor?] — blockId 0 hides that cursor. */
export type CursorTuple = [string, number, number, number] | [string, number, number, number, string];
/** [publicId, blockId, elementKey, stateKey, value] */
export type DragTuple = [string, number, string, string, number | string];

export type ServerMsg =
  /** Sent once on connect: your public id. */
  | { t: "hi"; id: string }
  /** One tick of activity on the cards you can see. `l`: public ids that left. */
  | { t: "f"; c?: CursorTuple[]; d?: CursorTuple[]; g?: DragTuple[]; l?: string[] }
  /** Who is online: total count and up to 50 public ids. */
  | { t: "r"; n: number; ids: string[] };

/** Parse a server message in the browser (defensive: the server is trusted, the network isn't). */
export function parseServerMsg(raw: string): ServerMsg | null {
  try {
    const m = JSON.parse(raw) as ServerMsg;
    if (!m || typeof m !== "object") return null;
    if (m.t === "hi" && typeof m.id === "string" && PUBLIC_ID.test(m.id)) return m;
    if (m.t === "r" && typeof m.n === "number" && Array.isArray(m.ids)) return m;
    if (m.t === "f") return m;
    return null;
  } catch {
    return null;
  }
}

/** Convert a pointer position to card-relative basis points (clamped). */
export function toCardCoords(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }) {
  const fx = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
  const fy = rect.height > 0 ? (clientY - rect.top) / rect.height : 0;
  const q = (f: number) => Math.max(0, Math.min(COORD_MAX, Math.round(f * COORD_MAX)));
  return { x: q(fx), y: q(fy) };
}

/** Card-relative basis points back to pixels inside a card of this size. */
export function fromCardCoords(x: number, y: number, size: { width: number; height: number }) {
  return { left: (x / COORD_MAX) * size.width, top: (y / COORD_MAX) * size.height };
}
