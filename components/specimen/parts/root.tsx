"use client";

import { SpecimenFrame } from "@/components/specimen/specimen-frame";
import type { PropsOf } from "@/lib/catalog/defs";

export function Specimen({ tokens, font, backdrop, backdropColors, presets, layout, children }: PropsOf<"Specimen"> & { children?: React.ReactNode }) {
  return (
    <SpecimenFrame
      tokens={tokens}
      font={font}
      backdrop={backdrop ?? "solid"}
      backdropColors={backdropColors ?? []}
      presets={presets ?? []}
      layout={layout ?? "center"}
    >
      {children}
    </SpecimenFrame>
  );
}
