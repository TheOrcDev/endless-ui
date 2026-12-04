import { ImageResponse } from "next/og";

import { EndlessUIMark } from "@/components/neon-labs/marks";
import { LOGO_HEIGHT, LOGO_WIDTH } from "@/lib/brand";

export const alt = "Endless UI — AI builds UI components with ui-sdk, forever. Live.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TILES = [
  { bg: "linear-gradient(135deg,#7c3aed,#db2777)", fg: "#fff", label: "Glass" },
  { bg: "#1d2b53", fg: "#ffec27", label: "8-BIT" },
  { bg: "#fde047", fg: "#000", label: "Brutal" },
  { bg: "#010a01", fg: "#33ff66", label: "> CRT" },
  { bg: "#e0e5ec", fg: "#4a5568", label: "Soft" },
  { bg: "#008080", fg: "#fff", label: "Win95" },
];

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#09090b", color: "#fafafa" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 28, color: "#a1a1aa" }}>
          <div style={{ width: 16, height: 16, borderRadius: 999, background: "#22c55e" }} />
          live · built with ui-sdk
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
            <EndlessUIMark viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`} height={124} width={(124 * LOGO_WIDTH) / LOGO_HEIGHT} />
            <div style={{ fontSize: 108, fontWeight: 700, letterSpacing: -3 }}>Endless UI</div>
          </div>
          <div style={{ fontSize: 36, color: "#a1a1aa" }}>AI builds UI components in every style, forever — and then uses them.</div>
        </div>
        <div style={{ display: "flex", gap: 18 }}>
          {TILES.map((t) => (
            <div key={t.label} style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 160, height: 84, borderRadius: 16, background: t.bg, color: t.fg, fontSize: 28, fontWeight: 700 }}>
              {t.label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
