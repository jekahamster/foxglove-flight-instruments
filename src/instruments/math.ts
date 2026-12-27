export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/** Wraps to [0, 360). */
export function wrap360(degrees: number): number {
  return ((degrees % 360) + 360) % 360;
}

export function sinDeg(degrees: number): number {
  return Math.sin((degrees * Math.PI) / 180);
}

export function cosDeg(degrees: number): number {
  return Math.cos((degrees * Math.PI) / 180);
}

/** Heading as three digits, where 359.6 reads 000 and not 360. */
export function formatHeading(degrees: number): string {
  return String(Math.round(wrap360(degrees)) % 360).padStart(3, "0");
}
