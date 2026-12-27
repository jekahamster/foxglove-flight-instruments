// Ported from qfi_AI, qfi_ALT, qfi_ASI, qfi_HI, qfi_TC and qfi_VSI in QFlightinstruments.
import { clamp, cosDeg, sinDeg } from "./math";
import { Instrument } from "./types";

const SIZE = 240;
const CENTER = { cx: 120, cy: 120 };

export const attitudeIndicator: Instrument = {
  title: "Attitude Indicator",
  size: SIZE,
  signals: ["roll", "pitch"],
  layers: (values) => {
    const roll = clamp(values.roll ?? 0, -180, 180);
    const delta = 1.7 * clamp(values.pitch ?? 0, -25, 25);
    const rotated = { rotate: -roll, ...CENTER };
    return [
      { type: "image", asset: "ai_back", ...rotated },
      {
        type: "image",
        asset: "ai_face",
        x: delta * sinDeg(roll),
        y: delta * cosDeg(roll),
        ...rotated,
      },
      { type: "image", asset: "ai_ring", ...rotated },
      { type: "image", asset: "ai_case" },
    ];
  },
};

export const altimeter: Instrument = {
  title: "Altimeter",
  size: SIZE,
  signals: ["altitude", "pressure"],
  layers: (values) => {
    const altitude = values.altitude ?? 0;
    const pressure = clamp(values.pressure ?? 29.92, 28, 31.5);
    return [
      { type: "image", asset: "alt_face_1", rotate: -(pressure - 28) * 100, ...CENTER },
      { type: "image", asset: "alt_face_2" },
      { type: "image", asset: "alt_face_3", rotate: altitude * 0.0036, ...CENTER },
      { type: "image", asset: "alt_hand_1", rotate: altitude * 0.036, ...CENTER },
      // The original truncates to whole feet here, which reads up to 1.5 ft high.
      { type: "image", asset: "alt_hand_2", rotate: (altitude % 1000) * 0.36, ...CENTER },
      { type: "image", asset: "alt_case" },
    ];
  },
};

/** Needle angle for the non-linear airspeed dial. */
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

export const airspeedIndicator: Instrument = {
  title: "Airspeed Indicator",
  size: SIZE,
  signals: ["airspeed"],
  layers: (values) => [
    { type: "image", asset: "asi_face" },
    { type: "image", asset: "asi_hand", rotate: airspeedAngle(values.airspeed ?? 0), ...CENTER },
    { type: "image", asset: "asi_case" },
  ],
};

export const headingIndicator: Instrument = {
  title: "Heading Indicator",
  size: SIZE,
  signals: ["heading"],
  layers: (values) => [
    { type: "image", asset: "hi_face", rotate: -(values.heading ?? 0), ...CENTER },
    { type: "image", asset: "hi_case" },
  ],
};

export const turnCoordinator: Instrument = {
  title: "Turn Coordinator",
  size: SIZE,
  signals: ["turnRate", "slipSkid"],
  layers: (values) => {
    const slip = clamp(values.slipSkid ?? 0, -15, 15);
    const turnRate = clamp(values.turnRate ?? 0, -6, 6);
    return [
      { type: "image", asset: "tc_back" },
      { type: "image", asset: "tc_ball", rotate: -slip, cx: 120, cy: -36 },
      { type: "image", asset: "tc_face_1" },
      { type: "image", asset: "tc_face_2" },
      { type: "image", asset: "tc_mark", rotate: (turnRate / 3) * 20, ...CENTER },
      { type: "image", asset: "tc_case" },
    ];
  },
};

export const verticalSpeedIndicator: Instrument = {
  title: "Vertical Speed Indicator",
  size: SIZE,
  signals: ["climbRate"],
  layers: (values) => [
    { type: "image", asset: "vsi_face" },
    {
      type: "image",
      asset: "vsi_hand",
      rotate: clamp(values.climbRate ?? 0, -2000, 2000) * 0.086,
      ...CENTER,
    },
    { type: "image", asset: "vsi_case" },
  ],
};
