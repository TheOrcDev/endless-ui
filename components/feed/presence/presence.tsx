"use client";

import { createContext, type ReactNode, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { viewerId } from "@/lib/client/viewer";
import { identityFor } from "@/lib/presence/identity";
import { fromCardCoords, toCardCoords } from "@/lib/presence/protocol";
import type { SharedStateStore } from "@/lib/state/client";

import { PresenceClient } from "./presence-client";

const PresenceContext = createContext<PresenceClient | null>(null);
export const usePresenceClient = () => useContext(PresenceContext);

const CARD = "article[data-block-id]";
const IDLE_FADE_MS = 6_000;
const MAX_DRAWN = 20;

const blockOf = (el: Element | null) => {
  const card = el?.closest<HTMLElement>(CARD);
  const id = Number(card?.dataset.blockId);
  return card && Number.isInteger(id) && id > 0 ? { card, id } : null;
};

/**
 * Owns this tab's presence socket: sends where the pointer is (relative to
 * the card under it), presses, and which cards are on screen; feeds remote
 * mid-drag values into the shared-state store.
 */
export function PresenceProvider({ url, enabled, store, children }: { url: string | null; enabled: boolean; store: SharedStateStore | null; children: ReactNode }) {
  const [client] = useState(() => (typeof window === "undefined" ? null : new PresenceClient()));
  useEffect(() => {
    // Dev-only handle for headless checks (scripts/check-multiplayer.ts).
    if (client && process.env.NODE_ENV !== "production") (window as unknown as { __endlessPresence?: PresenceClient }).__endlessPresence = client;
  }, [client]);

  useEffect(() => {
    if (!client || !enabled) return;
    const base = url ?? `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/presence`;
    client.connect(`${base}${base.includes("?") ? "&" : "?"}v=${encodeURIComponent(viewerId())}`);
    return () => client.close();
  }, [client, enabled, url]);

  // Remote drags → shared-state previews; local drags → socket.
  useEffect(() => {
    if (!client || !store) return;
    client.setDragHandler((b, e, k, v) => store.setPreview(b, e, k, v));
    store.setSendDrag((b, e, k, v) => client.drag(b, e, k, v));
    return () => {
      client.setDragHandler(null);
      store.setSendDrag(undefined);
    };
  }, [client, store]);

  // Pointer → card-relative cursor (mouse and pen only; touch sends taps).
  useEffect(() => {
    if (!client || !enabled) return;
    let last: { x: number; y: number } | null = null;
    const report = () => {
      if (!last) return;
      const hit = blockOf(document.elementFromPoint(last.x, last.y));
      if (!hit) return client.move(0, 0, 0);
      const { x, y } = toCardCoords(last.x, last.y, hit.card.getBoundingClientRect());
      client.move(hit.id, x, y);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      last = { x: e.clientX, y: e.clientY };
      const hit = blockOf(e.target as Element);
      if (!hit) return client.move(0, 0, 0);
      const { x, y } = toCardCoords(e.clientX, e.clientY, hit.card.getBoundingClientRect());
      client.move(hit.id, x, y);
    };
    const onDown = (e: PointerEvent) => {
      const hit = blockOf(e.target as Element);
      if (!hit) return;
      const { x, y } = toCardCoords(e.clientX, e.clientY, hit.card.getBoundingClientRect());
      client.press(hit.id, x, y);
    };
    const hide = () => {
      last = null;
      client.move(0, 0, 0);
    };
    const onOut = (e: PointerEvent) => !e.relatedTarget && hide();
    const onVis = () => document.visibilityState === "hidden" && hide();
    let scrollRaf = 0;
    const onScroll = () => {
      cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(report);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true, capture: true });
    document.addEventListener("pointerout", onOut);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("pagehide", hide);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("pointerout", onOut);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("pagehide", hide);
      cancelAnimationFrame(scrollRaf);
    };
  }, [client, enabled]);

  // Which cards are on screen (only their cursors are sent to us).
  useEffect(() => {
    if (!client || !enabled) return;
    const visible = new Set<number>();
    let t: ReturnType<typeof setTimeout> | null = null;
    const push = () => {
      t ??= setTimeout(() => {
        t = null;
        client.setInterest([...visible]);
      }, 150);
    };
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = Number((e.target as HTMLElement).dataset.blockId);
          if (e.isIntersecting) visible.add(id);
          else visible.delete(id);
        }
        push();
      },
      { rootMargin: "200px 0px" },
    );
    const seen = new WeakSet<Element>();
    const scan = () => {
      for (const el of document.querySelectorAll(CARD)) {
        if (seen.has(el)) continue;
        seen.add(el);
        io.observe(el);
      }
      for (const id of [...visible]) if (!document.querySelector(`${CARD}[data-block-id="${id}"]`)) visible.delete(id);
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      if (t) clearTimeout(t);
    };
  }, [client, enabled]);

  return <PresenceContext.Provider value={enabled ? client : null}>{children}</PresenceContext.Provider>;
}

/** Status, own id and the online roster (re-renders when they change). */
export function usePresence() {
  const client = usePresenceClient();
  useSyncExternalStore(
    (fn) => client?.subscribe(fn) ?? (() => {}),
    () => client?.getVersion() ?? 0,
    () => 0,
  );
  return client ? { status: client.status, me: client.me, roster: client.roster } : null;
}

/** Public ids of people whose cursor is on card `blockId`. */
export function usePeopleOn(blockId: number): string[] {
  const client = usePresenceClient();
  const [people, setPeople] = useState<string[]>([]);
  useEffect(() => {
    if (!client) return;
    const update = () => setPeople((before) => {
      const now = client.peopleOn(blockId);
      return now.join() === before.join() ? before : now;
    });
    update();
    return client.subscribeBlock(blockId, update);
  }, [client, blockId]);
  return client ? people : [];
}

// ---- drawing ----------------------------------------------------------------

/** Everyone else's cursors and click ripples on one card. Decorative: hidden from assistive tech. */
export function CursorLayer({ blockId }: { blockId: number }) {
  const client = usePresenceClient();
  const people = usePeopleOn(blockId);
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!client) return;
    return client.subscribeDowns(blockId, ([pid, , x, y]) => {
      const el = layer.current;
      if (!el) return;
      const { left, top } = fromCardCoords(x, y, { width: el.clientWidth, height: el.clientHeight });
      const r = document.createElement("span");
      r.className = "presence-ripple";
      r.style.cssText = `left:${left}px;top:${top}px;--c:${identityFor(pid).color}`;
      el.appendChild(r);
      setTimeout(() => r.remove(), 700);
    });
  }, [client, blockId]);

  if (!client || people.length === 0) return <div ref={layer} className="presence-layer" aria-hidden="true" />;
  return (
    <div ref={layer} className="presence-layer" aria-hidden="true">
      {people.slice(0, MAX_DRAWN).map((pid) => (
        <Cursor key={pid} pid={pid} client={client} layer={layer} />
      ))}
    </div>
  );
}

function Cursor({ pid, client, layer }: { pid: string; client: PresenceClient; layer: React.RefObject<HTMLDivElement | null> }) {
  const el = useRef<HTMLDivElement>(null);
  const who = identityFor(pid);
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let pos: { left: number; top: number } | null = null;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = client.cursors.get(pid);
      const box = layer.current;
      const node = el.current;
      if (!c || !box || !node) return;
      const target = fromCardCoords(c.x, c.y, { width: box.clientWidth, height: box.clientHeight });
      // Ease toward the latest sample (frames arrive ~10/s); snap on big jumps or reduced motion.
      if (!pos || reduce || Math.hypot(target.left - pos.left, target.top - pos.top) > 600) pos = target;
      else pos = { left: pos.left + (target.left - pos.left) * 0.35, top: pos.top + (target.top - pos.top) * 0.35 };
      node.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
      if (Date.now() - c.at > IDLE_FADE_MS) node.dataset.idle = "";
      else delete node.dataset.idle;
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [client, pid, layer]);
  return (
    <div ref={el} className="presence-cursor" style={{ "--c": who.color } as React.CSSProperties}>
      <svg width="16" height="20" viewBox="0 0 16 20" aria-hidden="true">
        <path d="M1 1l13.5 10.2-6 .9-3.2 5.8L1 1z" fill="var(--c)" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      <span className="presence-name">{who.name}</span>
    </div>
  );
}

/** Small coloured dots in a card's header: who's on this card right now. */
export function CardPeople({ blockId }: { blockId: number }) {
  const people = usePeopleOn(blockId);
  if (!people.length) return null;
  const names = people.map((p) => identityFor(p).name);
  return (
    <span className="presence-dots" title={names.join(", ")}>
      {people.slice(0, 4).map((p) => (
        <span key={p} className="presence-dot" style={{ background: identityFor(p).color }} aria-hidden="true" />
      ))}
      {people.length > 4 && <span className="presence-more">+{people.length - 4}</span>}
      <span className="sr-only">
        {people.length === 1 ? `${names[0]} is here` : `${people.length} people are here`}
      </span>
    </span>
  );
}

/** "↑ 3 above" / "↓ 2 below": people on cards that are scrolled out of view. Click to go there. */
export function OffscreenPeople() {
  const client = usePresenceClient();
  const [counts, setCounts] = useState<{ above: number; below: number; up: number | null; down: number | null }>({ above: 0, below: 0, up: null, down: null });
  useEffect(() => {
    if (!client) return;
    const measure = () => {
      let above = 0;
      let below = 0;
      let up: { id: number; d: number } | null = null;
      let down: { id: number; d: number } | null = null;
      const header = document.querySelector(".live-header")?.getBoundingClientRect().bottom ?? 0;
      const byBlock = new Map<number, number>();
      for (const c of client.cursors.values()) byBlock.set(c.b, (byBlock.get(c.b) ?? 0) + 1);
      for (const [b, n] of byBlock) {
        const card = document.querySelector(`${CARD}[data-block-id="${b}"]`);
        if (!card) continue;
        const r = card.getBoundingClientRect();
        if (r.bottom < header + 24) {
          above += n;
          if (!up || header - r.bottom < up.d) up = { id: b, d: header - r.bottom };
        } else if (r.top > window.innerHeight - 24) {
          below += n;
          if (!down || r.top - window.innerHeight < down.d) down = { id: b, d: r.top - window.innerHeight };
        }
      }
      setCounts((c) => (c.above === above && c.below === below && c.up === (up?.id ?? null) && c.down === (down?.id ?? null) ? c : { above, below, up: up?.id ?? null, down: down?.id ?? null }));
    };
    const t = setInterval(measure, 500);
    measure();
    return () => clearInterval(t);
  }, [client]);
  if (!client || (!counts.above && !counts.below)) return null;
  const go = (id: number | null) => {
    if (id == null) return;
    document.querySelector(`${CARD}[data-block-id="${id}"]`)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  };
  return (
    <>
      {counts.above > 0 && (
        <button type="button" className="presence-offscreen" data-side="top" onClick={() => go(counts.up)}>
          ↑ {counts.above} {counts.above === 1 ? "person" : "people"} above
        </button>
      )}
      {counts.below > 0 && (
        <button type="button" className="presence-offscreen" data-side="bottom" onClick={() => go(counts.down)}>
          ↓ {counts.below} {counts.below === 1 ? "person" : "people"} below
        </button>
      )}
    </>
  );
}

/** Up to five online people as overlapping dots, plus "you". */
export function OnlineFaces() {
  const p = usePresence();
  if (!p || p.status !== "open" || !p.me) return null;
  const others = p.roster.ids.filter((id) => id !== p.me).slice(0, 5);
  const me = identityFor(p.me);
  return (
    <span className="presence-faces" title={`You are ${me.name}`}>
      {others.map((id) => (
        <span key={id} className="presence-face" style={{ background: identityFor(id).color }} title={identityFor(id).name} aria-hidden="true" />
      ))}
      <span className="presence-face presence-me" style={{ background: me.color }} aria-hidden="true" />
      <span className="presence-you">you’re {me.name}</span>
    </span>
  );
}
