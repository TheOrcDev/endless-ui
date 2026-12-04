/*
 * The Endless UI logo, "pixel curtain": six columns of blue cells that hang
 * from a solid top edge and fade out at different depths, like a feed that
 * never ends. Every surface draws it from this data (the nav mark, the OG
 * image, the apple icon, app/icon.svg), so change it here and nowhere else.
 *
 * Traced from the 1024px master (76px cells on an 84px pitch); the units
 * below are that grid divided by four.
 */

export const BRAND_BLUE = "#196cff";

/** One cell's side, and the distance from one cell to the next. */
export const LOGO_CELL = 19;
export const LOGO_PITCH = 21;

/** Each column's solid cells, left to right, before its fade starts. */
const SOLID_RUNS = [2, 5, 3, 6, 4, 1] as const;
/** The fade that ends every column. */
const FADE = [0.75, 0.5, 0.25, 0.1] as const;

const ROWS = Math.max(...SOLID_RUNS) + FADE.length;

/** The mark's bounding box: 124 × 208. */
export const LOGO_WIDTH = SOLID_RUNS.length * LOGO_PITCH - (LOGO_PITCH - LOGO_CELL);
export const LOGO_HEIGHT = ROWS * LOGO_PITCH - (LOGO_PITCH - LOGO_CELL);

/** The mark's own box, with no padding: what sits beside text. */
export const LOGO_VIEWBOX = `0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`;

/** A square viewBox with the mark centred, for icons. */
export const LOGO_SQUARE_VIEWBOX = `${-(LOGO_HEIGHT - LOGO_WIDTH) / 2} 0 ${LOGO_HEIGHT} ${LOGO_HEIGHT}`;

export interface LogoCell {
  x: number;
  y: number;
  opacity: number;
}

export const LOGO_CELLS: readonly LogoCell[] = SOLID_RUNS.flatMap((solid, column) =>
  [...Array<number>(solid).fill(1), ...FADE].map((opacity, row) => ({
    x: column * LOGO_PITCH,
    y: row * LOGO_PITCH,
    opacity,
  })),
);

/** The mark as a standalone SVG document (what app/icon.svg holds). */
export function logoSvg(): string {
  const rects = LOGO_CELLS.map(
    ({ x, y, opacity }) =>
      `  <rect x="${x}" y="${y}" width="${LOGO_CELL}" height="${LOGO_CELL}"${opacity < 1 ? ` fill-opacity="${opacity}"` : ""}/>`,
  );
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_SQUARE_VIEWBOX}" fill="${BRAND_BLUE}">`,
    ...rects,
    "</svg>",
    "",
  ].join("\n");
}
