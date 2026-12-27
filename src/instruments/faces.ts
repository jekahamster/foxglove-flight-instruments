/**
 * Dial faces for units that the original artwork does not have. See docs/units.md for the real
 * instruments they follow. Sizes and radii match the original faces, so hands and cases are shared.
 */
import { Dial, arc, face, label, numeral, polar, steps, ticks } from "./dial";
import { clamp } from "./math";

/** Needle angle for the non-linear airspeed dial of the original, in knots. */
export function airspeedAngle(knots: number): number {
  const v = clamp(knots, 0, 235);
  if (v < 40) {
    return 0.9 * v;
  } else if (v < 70) {
    return 36 + 1.8 * (v - 40);
  } else if (v < 130) {
    return 90 + 2 * (v - 70);
  } else if (v < 160) {
    return 210 + 1.8 * (v - 130);
  }
  return 264 + 1.2 * (v - 160);
}

/** Speed limits of the light aircraft on the original dial, in knots. */
const LIMITS = { vso: 40, vs1: 45, vfe: 85, vno: 130, vne: 158 };

/** The original dial with other numbers: the needle and colored arcs stay where they are. */
function airspeedFace(options: {
  unit: string;
  perKnot: number;
  range: [number, number];
  minor: number;
  major: number;
  numbers: number[];
}): Dial {
  const { unit, perKnot, range, minor, major, numbers } = options;
  const angle = (value: number) => airspeedAngle(value / perKnot);
  const at = (limit: keyof typeof LIMITS) => airspeedAngle(LIMITS[limit]);
  const all = steps(range[0], range[1], minor);
  return [
    face(),
    arc(at("vso"), at("vfe"), 77.5, 87.5, "#fff"),
    arc(at("vs1"), at("vno"), 67.5, 77.5, "#00c300"),
    arc(at("vno"), at("vne"), 67.5, 77.5, "#f5f500"),
    ticks(all.filter((v) => v % major !== 0).map(angle), 72.5, 92.5, 0.8),
    ticks(all.filter((v) => v % major === 0).map(angle), 67.5, 92.5, 1.8),
    ticks([at("vne")], 67.5, 92.5, 2, "#f00"),
    ...numbers.map((value) => numeral(value, angle(value), 54, 13.5)),
    label("AIRSPEED", 120, 45.5, 12),
    label(unit, 120, 146, 12),
  ];
}

export const AIRSPEED_KMH = airspeedFace({
  unit: "km/h",
  perKnot: 1.852,
  range: [80, 370],
  minor: 10,
  major: 50,
  numbers: steps(100, 350, 50),
});

export const AIRSPEED_MPH = airspeedFace({
  unit: "MPH",
  perKnot: 1.852 / 1.609344,
  range: [50, 230],
  minor: 5,
  major: 10,
  numbers: steps(60, 220, 20),
});

/** Linear, because drones spend their time below the first mark of the light aircraft dial. */
export function airspeedMpsAngle(mps: number): number {
  return 5.2 * clamp(mps, 0, 65);
}

/** Has no colored arcs: the limits of a light aircraft mean nothing for a drone. */
export const AIRSPEED_MPS: Dial = [
  face(),
  ticks(
    steps(0, 60, 1)
      .filter((v) => v % 5 !== 0)
      .map(airspeedMpsAngle),
    82.5,
    92.5,
    0.8,
  ),
  ticks(steps(0, 60, 5).map(airspeedMpsAngle), 72.5, 92.5, 1.8),
  ...steps(0, 60, 10).map((value) => numeral(value, airspeedMpsAngle(value), 60, 17)),
  label("AIRSPEED", 120, 89, 11),
  label("m/s", 120, 146, 12),
];

/** Zero at 9 o'clock and 10 m/s where the original has 2,000 ft/min (10.16 m/s). */
export function climbMpsAngle(mps: number): number {
  return 17.2 * clamp(mps, -10, 10);
}

const CLIMB_NUMBERS = [2, 4, 6, 8];
const bothWays = (values: number[]) => [...values, ...values.map((value) => -value)];

export const CLIMB_MPS: Dial = [
  face(),
  ticks(
    bothWays(steps(0.5, 9.5, 1)).map((v) => climbMpsAngle(v) - 90),
    82.5,
    92.5,
    1.6,
  ),
  ticks(
    [0, ...bothWays(steps(1, 10, 1))].map((v) => climbMpsAngle(v) - 90),
    73,
    92.5,
    1.8,
  ),
  numeral(0, -90, 64, 19),
  ...bothWays(CLIMB_NUMBERS).map((v) => numeral(Math.abs(v), climbMpsAngle(v) - 90, 61, 19)),
  numeral(10, 90, 58, 19),
  label("UP", 76, 102.5, 10.5),
  label("DN", 76, 137.5, 10.5),
  label("VERTICAL", 122, 97, 9.5, { anchor: "start" }),
  label("SPEED", 122, 108.5, 9.5, { anchor: "start" }),
  label("METRES", 122, 133, 9.5, { anchor: "start" }),
  label("PER SECOND", 122, 144.5, 9.5, { anchor: "start" }),
];

/** 1,000 m per turn of the long hand and 10,000 m per turn of the short one. */
export const ALTITUDE_M: Dial = [
  face({ from: 80, to: 100, inner: 52, outer: 82 }),
  ticks(
    steps(0, 99, 1)
      .filter((v) => v % 5 !== 0 && v !== 25)
      .map((v) => v * 3.6),
    84.5,
    92,
    0.8,
  ),
  ticks(
    steps(5, 95, 10)
      .filter((v) => v !== 25)
      .map((v) => v * 3.6),
    81,
    92,
    1.2,
  ),
  ticks(
    steps(0, 9, 1).map((v) => v * 36),
    77,
    92,
    1.8,
  ),
  ticks([90], 82.5, 111, 3.6),
  ...steps(0, 9, 1).map((value) => numeral(value, value * 36, 66, 18)),
  label("100", polar(-16, 73).x, polar(-16, 73).y, 7.5, { rotate: -16 }),
  label("METRES", polar(18, 73).x, polar(18, 73).y, 6.5, { rotate: 18 }),
  label("ALT", 144, 98, 14),
  label("TO 10 000 m", 120, 152, 7),
];

const HPA = { min: 940, max: 1050 };

/** Rotation that brings a pressure into the altimeter's window. */
export function pressureHpaAngle(hPa: number): number {
  return -3 * (clamp(hPa, HPA.min, HPA.max) - HPA.min);
}

export const PRESSURE_HPA: Dial = [
  arc(0, 180, 0, 85, "#1e1e1e"),
  arc(180, 360, 0, 85, "#1e1e1e"),
  ...[1, 5].map((step) =>
    ticks(
      steps(HPA.min, HPA.max, step).map((v) => 90 - pressureHpaAngle(v)),
      step === 1 ? 75 : 72,
      85,
      step === 1 ? 0.6 : 1.2,
    ),
  ),
  ...steps(HPA.min, HPA.max, 5).map((value) => {
    const angle = 90 - pressureHpaAngle(value);
    const { x, y } = polar(angle, 62);
    return label(String(value), x, y, 7.5, { rotate: angle - 90 });
  }),
];

/** Length of the EADI's vertical speed bar in m/s, compressed at higher rates like the original. */
export function climbBarLengthMps(mps: number): number {
  const rate = Math.min(Math.abs(mps), 34);
  if (rate <= 5) {
    return 6 * rate;
  } else if (rate <= 10) {
    return 30 + 4 * (rate - 5);
  }
  return 50 + (rate - 10);
}

const rect = (x: number, y: number, width: number, height: number) =>
  `M${x} ${y}h${width}v${height}h${-width}Z`;

export const EADI_CLIMB_MPS: Dial = [
  { type: "path", d: rect(0, 0, 19, 150), fill: "#323232" },
  {
    type: "path",
    d:
      rect(0, 74.5, 19, 1) +
      bothWays([2.5, 5, 7.5, 10, 20, 30])
        .map((v) => {
          const labelled = [5, 10, 30].includes(Math.abs(v));
          const y = 74.5 - Math.sign(v) * climbBarLengthMps(v);
          return labelled ? rect(8, y, 2, 1) : rect(6, y, 4, 1);
        })
        .join(""),
    fill: "#fff",
  },
  ...bothWays([5, 10, 30]).map((v) =>
    label(String(Math.abs(v)), 4, 75 - Math.sign(v) * climbBarLengthMps(v), 8.5, { narrow: true }),
  ),
];
