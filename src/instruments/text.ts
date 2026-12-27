import { Layer } from "./types";

export const LIME = "#00ff00";
export const MAGENTA = "#ff00ff";
export const WHITE = "#ffffff";

// The original's 12, 11 and 10 pt fonts at 96 dpi.
export const MEDIUM = 16;
export const SMALL = 44 / 3;
export const XSMALL = 40 / 3;

/** Advance of one condensed Courier character, relative to the font size. */
export const CHAR_ADVANCE = 0.6 * 0.75;

export function text(
  content: string,
  x: number,
  y: number,
  size: number,
  color: string,
): Extract<Layer, { type: "text" }> {
  return { type: "text", text: content, x, y, size, color };
}
