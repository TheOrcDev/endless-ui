"use client";

import { ChevronLeft, ChevronRight, Heart, Star, Zap } from "lucide-react";
import { Slider as RSlider, ToggleGroup } from "radix-ui";
import { useMemo, useRef, useState } from "react";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function Calendar({ month, year, selected, rangeEnd, weekStart, skin }: PropsOf<"Calendar">) {
  const s = useSurface(skin, "surface");
  const [view, setView] = useState({ m: month - 1, y: year });
  const [sel, setSel] = useState<{ a: number | null; b: number | null; m: number; y: number }>({ a: selected ?? null, b: rangeEnd ?? null, m: month - 1, y: year });
  const mon = (weekStart ?? "mon") === "mon";
  const days = useMemo(() => {
    const first = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
    const lead = mon ? (first + 6) % 7 : first;
    const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
    return [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [view, mon]);
  const heads = mon ? ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const sameMonth = sel.m === view.m && sel.y === view.y;
  const lo = sameMonth && sel.a && sel.b ? Math.min(sel.a, sel.b) : null;
  const hi = sameMonth && sel.a && sel.b ? Math.max(sel.a, sel.b) : null;
  const step = (d: number) => setView(({ m, y }) => ({ m: (m + d + 12) % 12, y: y + Math.floor((m + d) / 12) }));
  const pick = (d: number) =>
    setSel((cur) => (cur.m === view.m && cur.y === view.y && cur.a && !cur.b && rangeEnd != null ? { ...cur, b: d } : { a: d, b: null, m: view.m, y: view.y }));
  return (
    <div {...s} className={`${s.className} sp-cal`} style={{ ...s.style }}>
      <div className="sp-cal-head">
        <button type="button" className="sp-cal-nav" onClick={() => step(-1)} aria-label="Previous month">
          <ChevronLeft style={{ width: "1em", height: "1em" }} />
        </button>
        <span style={{ fontWeight: 700, fontSize: "0.875em" }}>
          {MONTHS[view.m]} {view.y}
        </span>
        <button type="button" className="sp-cal-nav" onClick={() => step(1)} aria-label="Next month">
          <ChevronRight style={{ width: "1em", height: "1em" }} />
        </button>
      </div>
      <div className="sp-cal-grid">
        {heads.map((h) => (
          <span key={h} className="sp-cal-dow">
            {h}
          </span>
        ))}
        {days.map((d, i) => {
          if (d === null) return <span key={`e${i}`} />;
          const isSel = sameMonth && (d === sel.a || d === sel.b);
          const inRange = lo !== null && hi !== null && d > lo && d < hi;
          return (
            <button key={d} type="button" className="sp-cal-day" data-selected={isSel ? "" : undefined} data-range={inRange ? "" : undefined} onClick={() => pick(d)}>
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function hslToHex(h: number, s: number, l: number) {
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255).toString(16).padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

export function ColorPicker({ label, swatches, value, showHue, skin }: PropsOf<"ColorPicker">) {
  const s = useSurface(skin, "surface");
  const [color, setColor] = useState((value ?? swatches[0]).slice(0, 7));
  const [hue, setHue] = useState(200);
  return (
    <div {...s} className={`${s.className} sp-colorpicker`} style={{ ...s.style }}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      <div className="sp-swatches">
        {swatches.map((c) => (
          <button key={c} type="button" className="sp-swatch" aria-label={c} data-selected={c.slice(0, 7).toLowerCase() === color.toLowerCase() ? "" : undefined} style={{ background: c }} onClick={() => setColor(c.slice(0, 7))} />
        ))}
      </div>
      {showHue && (
        <RSlider.Root
          className="sp-slider"
          value={[hue]}
          max={360}
          step={1}
          onValueChange={([h]) => {
            setHue(h);
            setColor(hslToHex(h, 85, 0.55));
          }}
        >
          <RSlider.Track className="sp-hue-track">
            <RSlider.Range />
          </RSlider.Track>
          <RSlider.Thumb className="sp-hue-thumb" aria-label="Hue" style={{ background: color }} />
        </RSlider.Root>
      )}
      <div className="sp-color-preview">
        <span className="sp-color-chip" style={{ background: color }} />
        <code style={{ fontSize: "0.8125em", fontFamily: "inherit" }}>{color.toUpperCase()}</code>
      </div>
    </div>
  );
}

export function OtpInput({ length, value, label, skin }: PropsOf<"OtpInput">) {
  const s = useSurface(skin, "surface");
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const initial = (value ?? "").slice(0, length).split("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5em", alignItems: "center" }}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      <div style={{ display: "flex", gap: "0.5em" }}>
        {Array.from({ length }, (_, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            {...s}
            className={`${s.className} sp-otp`}
            inputMode="numeric"
            maxLength={1}
            aria-label={`Digit ${i + 1}`}
            defaultValue={initial[i] ?? ""}
            onChange={(e) => {
              e.target.value = e.target.value.replace(/\D/g, "");
              if (e.target.value) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !e.currentTarget.value) refs.current[i - 1]?.focus();
            }}
          />
        ))}
      </div>
    </div>
  );
}

const RATING_ICON = { star: Star, heart: Heart, zap: Zap } as const;

export function Rating({ max, value, icon, label }: PropsOf<"Rating">) {
  const [v, setV] = useState(Math.min(value, max));
  const [hover, setHover] = useState<number | null>(null);
  const I = RATING_ICON[icon ?? "star"];
  const shown = hover ?? v;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4em", alignItems: "center" }}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      <div style={{ display: "flex", gap: "0.2em" }} onMouseLeave={() => setHover(null)}>
        {Array.from({ length: max }, (_, i) => (
          <button key={i} type="button" className="sp-rating-btn" aria-label={`${i + 1} of ${max}`} data-on={i < shown ? "" : undefined} onMouseEnter={() => setHover(i + 1)} onClick={() => setV(i + 1)}>
            <I style={{ width: "1.4em", height: "1.4em" }} fill={i < shown ? "currentColor" : "none"} strokeWidth={2} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function SegmentedControl({ options, value, skin }: PropsOf<"SegmentedControl">) {
  const s = useSurface(skin, "muted");
  const [v, setV] = useState(value && options.includes(value) ? value : options[0]);
  return (
    <ToggleGroup.Root type="single" value={v} onValueChange={(n) => n && setV(n)} {...s} className={`${s.className} sp-segmented`} style={{ ...s.style }}>
      {options.map((o) => (
        <ToggleGroup.Item key={o} value={o} className="sp-segment">
          {o}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
