"use client";

import { useMemo } from "react";

import { tokensToVars } from "@/lib/catalog/tokens-css";
import type { BackdropId, FontId, PresetId, Tokens } from "@/lib/catalog/schema-parts";

export { tokensToVars };
import { SpecimenContext } from "@/lib/catalog/specimen-context";

export interface SpecimenFrameProps {
  tokens: Tokens;
  font: FontId;
  backdrop: BackdropId;
  backdropColors: readonly string[];
  presets: readonly PresetId[];
  layout: "center" | "row" | "grid";
  children?: React.ReactNode;
}

export function SpecimenFrame(props: SpecimenFrameProps) {
  const ctx = useMemo(() => ({ presets: props.presets }), [props.presets]);
  return (
    <SpecimenContext.Provider value={ctx}>
      <div
        className={`specimen bd-${props.backdrop}`}
        style={tokensToVars(props.tokens, props.font, props.backdropColors)}
      >
        <div className={`specimen-stage layout-${props.layout}`}>{props.children}</div>
      </div>
    </SpecimenContext.Provider>
  );
}
