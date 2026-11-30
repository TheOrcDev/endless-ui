"use client";

import {
  Calendar as UICalendar,
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
} from "@ui-sdk/react/calendar";
import {
  ColorPicker as UIColorPicker,
  ColorPickerArea,
  ColorPickerAreaThumb,
  ColorPickerInput,
  ColorPickerSlider,
  ColorPickerSliderThumb,
  ColorPickerSwatch,
  ColorPickerSwatches,
  ColorPickerSwatchItem,
} from "@ui-sdk/react/color-picker";
import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input";
import { Rating as UIRating, RatingItem } from "@ui-sdk/react/rating";
import { SegmentedControl as UISegmented, SegmentedControlIndicator, SegmentedControlItem } from "@ui-sdk/react/segmented-control";
import { ChevronLeft, ChevronRight, Heart, Star, Zap } from "lucide-react";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";
import { useSharedState } from "@/lib/state/client";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(Math.min(d, new Date(Date.UTC(y, m, 0)).getUTCDate()))}`;

export function Calendar({ month, year, selected, rangeEnd, weekStart, skin }: PropsOf<"Calendar">) {
  const s = useSurface(skin, "surface");
  const range = !!(selected && rangeEnd);
  const [a, b] = range ? [selected!, rangeEnd!].sort((x, y) => x - y) : [selected ?? 0, 0];
  const initial: string | string[] | null = range ? [iso(year, month, a), iso(year, month, b)] : selected ? iso(year, month, selected) : null;
  const [picked, setPicked] = useSharedState<string | string[] | null>("value", initial);
  const common = {
    defaultMonth: `${year}-${pad(month)}`,
    weekStartsOn: (weekStart ?? "mon") === "mon" ? 1 : 0,
    "aria-label": "Calendar",
    className: `${s.className} sp-cal`,
    "data-tone": s["data-tone"],
    style: s.style,
  } as const;
  const body = (
    <>
      <div className="sp-cal-head">
        <CalendarPrevious className="sp-cal-nav" aria-label="Previous month">
          <ChevronLeft style={{ width: "1em", height: "1em" }} />
        </CalendarPrevious>
        <CalendarHeading style={{ fontWeight: 700, fontSize: "0.875em" }} />
        <CalendarNext className="sp-cal-nav" aria-label="Next month">
          <ChevronRight style={{ width: "1em", height: "1em" }} />
        </CalendarNext>
      </div>
      <CalendarGrid className="sp-cal-table">
        <CalendarWeekdays>{(index) => <CalendarWeekday index={index} className="sp-cal-dow" />}</CalendarWeekdays>
        <CalendarWeeks>{(cell) => <CalendarDay value={cell.date} className="sp-cal-day" />}</CalendarWeeks>
      </CalendarGrid>
    </>
  );
  if (range) {
    return (
      <UICalendar mode="range" value={Array.isArray(picked) && picked.length === 2 ? (picked as [string, string]) : null} onValueChange={(next, d) => setPicked(next as string[] | null, d)} {...common}>
        {body}
      </UICalendar>
    );
  }
  return (
    <UICalendar value={typeof picked === "string" ? picked : null} onValueChange={(next, d) => setPicked(next as string | null, d)} {...common}>
      {body}
    </UICalendar>
  );
}

export function ColorPicker({ label, swatches, value, showHue, skin }: PropsOf<"ColorPicker">) {
  const s = useSurface(skin, "surface");
  const field = useSurface(skin, "surface");
  // Dragging the hue area streams to everyone watching (presence); the colour you let go of is saved.
  const [color, setColor] = useSharedState<string>("value", (value ?? swatches[0]).slice(0, 7), { preview: true });
  return (
    <UIColorPicker aria-label={label ?? "Colour"} space="hsv" format="hex" value={color} onValueChange={(next, d) => setColor(next, d)} {...s} className={`${s.className} sp-colorpicker`}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      {showHue && (
        <>
          <ColorPickerArea className="sp-color-area">
            <ColorPickerAreaThumb className="sp-color-thumb" />
          </ColorPickerArea>
          <ColorPickerSlider channel="hue" className="sp-color-slider">
            <ColorPickerSliderThumb className="sp-color-thumb" />
          </ColorPickerSlider>
        </>
      )}
      <ColorPickerSwatches aria-label="Presets" className="sp-swatches">
        {swatches.map((c) => (
          <ColorPickerSwatchItem key={c} value={c.slice(0, 7)} className="sp-swatch" />
        ))}
      </ColorPickerSwatches>
      <div className="sp-color-preview">
        <ColorPickerSwatch className="sp-color-chip" />
        <ColorPickerInput aria-label="Hex" {...field} className={`${field.className} sp-color-input`} />
      </div>
    </UIColorPicker>
  );
}

export function OtpInput({ length, value, label, skin }: PropsOf<"OtpInput">) {
  const s = useSurface(skin, "surface");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5em", alignItems: "center" }}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      <OTPInput maxLength={length} pattern="digits" defaultValue={(value ?? "").slice(0, length)} aria-label={label ?? "Verification code"} autoComplete="one-time-code">
        <OTPInputGroup style={{ display: "flex", gap: "0.5em" }}>
          {Array.from({ length }, (_, i) => (
            <OTPInputSlot key={i} index={i} {...s} className={`${s.className} sp-otp`} />
          ))}
        </OTPInputGroup>
      </OTPInput>
    </div>
  );
}

const RATING_ICON = { star: Star, heart: Heart, zap: Zap } as const;

export function Rating({ max, value, icon, label }: PropsOf<"Rating">) {
  const I = RATING_ICON[icon ?? "star"];
  const [rating, setRating] = useSharedState<number | null>("value", Math.min(value, max));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4em", alignItems: "center" }}>
      {label && <span style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</span>}
      <UIRating aria-label={label ?? "Rating"} max={max} value={rating} onValueChange={(next, d) => setRating(next, d)} className="sp-rating">
        <RatingItem className="sp-rating-btn">
          <I aria-hidden="true" className="sp-rating-icon" style={{ width: "1.4em", height: "1.4em" }} strokeWidth={2} />
        </RatingItem>
      </UIRating>
    </div>
  );
}

export function SegmentedControl({ label, options, value, skin }: PropsOf<"SegmentedControl">) {
  const s = useSurface(skin, "muted");
  const initial = value && options.includes(value) ? value : options[0];
  const [v, setV] = useSharedState<string | null>("value", initial);
  return (
    <UISegmented aria-label={label ?? "Options"} value={v} onValueChange={(next, d) => setV(next as string | null, d)} {...s} className={`${s.className} sp-segmented`}>
      <SegmentedControlIndicator className="sp-segment-indicator" />
      {options.map((o) => (
        <SegmentedControlItem key={o} value={o} className="sp-segment">
          {o}
        </SegmentedControlItem>
      ))}
    </UISegmented>
  );
}
