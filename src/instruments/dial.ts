/** Building blocks for scales that are drawn from numbers instead of the original artwork. */
import { cosDeg, sinDeg } from "./math";

export type DialShape =
  | { type: "path"; d: string; fill: string }
  | {
      type: "text";
      text: string;
      x: number;
      y: number;
      size: number;
      bold?: boolean;
      narrow?: boolean;
      rotate?: number;
      anchor?: "start" | "middle";
    };

/** A static drawing. Create it once, outside of rendering: it is only redrawn when replaced. */
export type Dial = readonly DialShape[];

const CENTER = 120;
export const FACE_RADIUS = 111.25;
export const FACE_COLOR = "#1e1e1e";

/** Point on the dial; angles are clockwise from the top. */
export function polar(angle: number, radius: number): { x: number; y: number } {
  return { x: CENTER + radius * sinDeg(angle), y: CENTER - radius * cosDeg(angle) };
}

const round = (value: number) => Number(value.toFixed(2));
const point = (angle: number, radius: number) => {
  const { x, y } = polar(angle, radius);
  return `${round(x)} ${round(y)}`;
};

/** Multiples of `step` from `from` to `to`, without accumulating rounding errors. */
export function steps(from: number, to: number, step: number): number[] {
  return Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
}

function sector(from: number, to: number, inner: number, outer: number): string {
  const large = to - from > 180 ? 1 : 0;
  return (
    `M${point(from, outer)}A${outer} ${outer} 0 ${large} 1 ${point(to, outer)}` +
    `L${point(to, inner)}A${inner} ${inner} 0 ${large} 0 ${point(from, inner)}Z`
  );
}

export function arc(
  from: number,
  to: number,
  inner: number,
  outer: number,
  fill: string,
): DialShape {
  return { type: "path", d: sector(from, to, inner, outer), fill };
}

/** Radial ticks, all in one path. */
export function ticks(
  angles: readonly number[],
  inner: number,
  outer: number,
  width: number,
  fill = "#fff",
): DialShape {
  const d = angles.map((angle) => {
    const { x, y } = { x: (width / 2) * cosDeg(angle), y: (width / 2) * sinDeg(angle) };
    const [a, b] = [polar(angle, inner), polar(angle, outer)];
    const corners = [
      [a.x - x, a.y - y],
      [b.x - x, b.y - y],
      [b.x + x, b.y + y],
      [a.x + x, a.y + y],
    ];
    return `M${corners.map((corner) => corner.map(round).join(" ")).join("L")}Z`;
  });
  return { type: "path", d: d.join(""), fill };
}

/** The round background, optionally with a window through which a layer below shows. */
export function face(window?: {
  from: number;
  to: number;
  inner: number;
  outer: number;
}): DialShape {
  const r = FACE_RADIUS;
  const disc = `M${CENTER} ${CENTER - r}A${r} ${r} 0 1 1 ${CENTER} ${CENTER + r}A${r} ${r} 0 1 1 ${CENTER} ${CENTER - r}Z`;
  const hole = window ? sector(window.from, window.to, window.inner, window.outer) : "";
  return { type: "path", d: disc + hole, fill: FACE_COLOR };
}

export function label(
  text: string,
  x: number,
  y: number,
  size: number,
  options: { bold?: boolean; narrow?: boolean; rotate?: number; anchor?: "start" | "middle" } = {},
): DialShape {
  return { type: "text", text, x, y, size, ...options };
}

/** A number on the scale, upright. */
export function numeral(value: number, angle: number, radius: number, size: number): DialShape {
  const { x, y } = polar(angle, radius);
  return label(String(value), x, y, size, { bold: true });
}
