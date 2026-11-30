/**
 * Public identity for a viewer: a short id, a generated name and a colour.
 * Everything is derived from the private `viewerId` (sessionStorage), so the
 * server and every browser agree without storing anything, and nobody can
 * type a name (nothing to moderate).
 *
 * The private viewerId never leaves the tab except to our own API; other
 * viewers only ever see the public id.
 */

/** FNV-1a, 32-bit. */
function fnv1a(s: string, seed = 0x811c9dc5): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/** 10-char public id (base36), stable for a viewerId. */
export function publicId(viewerId: string): string {
  const a = fnv1a(viewerId).toString(36).padStart(7, "0");
  const b = fnv1a(viewerId, 0x9e3779b9).toString(36).padStart(7, "0");
  return (a + b).slice(0, 10);
}

export const PUBLIC_ID = /^[0-9a-z]{10}$/;

const ADJECTIVES = [
  "Amber", "Brave", "Calm", "Cosmic", "Dapper", "Eager", "Fuzzy", "Gentle",
  "Happy", "Jolly", "Keen", "Lucky", "Mellow", "Nimble", "Plucky", "Quiet",
  "Rapid", "Sunny", "Swift", "Tidy", "Witty", "Zesty", "Bold", "Cheery",
  "Clever", "Dreamy", "Fancy", "Groovy", "Lively", "Mighty", "Proud", "Spry",
];
const ANIMALS = [
  "Otter", "Fox", "Panda", "Koala", "Lynx", "Owl", "Heron", "Badger",
  "Gecko", "Moth", "Hare", "Seal", "Wren", "Yak", "Ibis", "Newt",
  "Bison", "Crane", "Dingo", "Egret", "Ferret", "Gibbon", "Hippo", "Jackal",
  "Lemur", "Marten", "Narwhal", "Ocelot", "Puffin", "Quokka", "Robin", "Tapir",
];

/**
 * Cursor colours. Each is a label background with white text and passes
 * WCAG AA (4.5:1) against #fff — checked in identity.test.ts.
 */
export const CURSOR_COLORS = [
  "#d6336c", // pink
  "#c2410c", // orange
  "#a16207", // amber
  "#15803d", // green
  "#0f766e", // teal
  "#0369a1", // sky
  "#1d4ed8", // blue
  "#6d28d9", // violet
  "#a21caf", // fuchsia
  "#be123c", // rose
  "#4d7c0f", // lime
  "#475569", // slate
] as const;

export interface Identity {
  id: string;
  name: string;
  color: string;
}

/** Name and colour for a public id (same result everywhere). */
export function identityFor(pid: string): Identity {
  const h = fnv1a(pid, 0x2545f491);
  return {
    id: pid,
    name: `${ADJECTIVES[h % ADJECTIVES.length]} ${ANIMALS[(h >>> 8) % ANIMALS.length]}`,
    color: CURSOR_COLORS[(h >>> 16) % CURSOR_COLORS.length],
  };
}
