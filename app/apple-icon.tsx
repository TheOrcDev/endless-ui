import { ImageResponse } from "next/og";

import { EndlessUIMark } from "@/components/neon-labs/marks";
import { LOGO_HEIGHT, LOGO_WIDTH } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The home-screen icon: the mark on white, padded like the 1024px master. iOS fills transparency with black. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#ffffff" }}>
        <EndlessUIMark height={148} width={(148 * LOGO_WIDTH) / LOGO_HEIGHT} />
      </div>
    ),
    { ...size },
  );
}
