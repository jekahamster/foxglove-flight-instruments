// Ported from qfi_AI, qfi_ALT, qfi_ASI, qfi_HI, qfi_TC and qfi_VSI in QFlightinstruments.
import {
  AIRSPEED_KMH,
  AIRSPEED_MPH,
  AIRSPEED_MPS,
  ALTITUDE_M,
  CLIMB_MPS,
  PRESSURE_HPA,
  airspeedAngle,
  airspeedMpsAngle,
  climbMpsAngle,
  pressureHpaAngle,
} from "./faces";
import { clamp, cosDeg, sinDeg } from "./math";
import { Instrument, Layer } from "./types";
import { DisplayUnits, toDisplay } from "../signals/displayUnits";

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

function pressureDrum(inHg: number, units: DisplayUnits): Layer {
  if (units.pressure === "hpa") {
    const rotate = pressureHpaAngle(toDisplay("pressure", units, inHg));
    return { type: "dial", dial: PRESSURE_HPA, rotate, ...CENTER };
  }
  const rotate = -(clamp(inHg, 28, 31.5) - 28) * 100;
  return { type: "image", asset: "alt_face_1", rotate, ...CENTER };
}

export const altimeter: Instrument = {
  title: "Altimeter",
  size: SIZE,
  signals: ["altitude", "pressure"],
  layers: (values, { units }) => {
    const altitude = toDisplay("altitude", units, values.altitude ?? 0);
    const pressure = pressureDrum(values.pressure ?? 29.92, units);
    if (units.altitude === "m") {
      return [
        pressure,
        { type: "dial", dial: ALTITUDE_M },
        { type: "image", asset: "alt_hand_1", rotate: altitude * 0.036, ...CENTER },
        { type: "image", asset: "alt_hand_2", rotate: (altitude % 1000) * 0.36, ...CENTER },
        { type: "image", asset: "alt_case" },
      ];
    }
    return [
      pressure,
      { type: "image", asset: "alt_face_2" },
      { type: "image", asset: "alt_face_3", rotate: altitude * 0.0036, ...CENTER },
      { type: "image", asset: "alt_hand_1", rotate: altitude * 0.036, ...CENTER },
      // The original truncates to whole feet here, which reads up to 1.5 ft high.
      { type: "image", asset: "alt_hand_2", rotate: (altitude % 1000) * 0.36, ...CENTER },
      { type: "image", asset: "alt_case" },
    ];
  },
};

const AIRSPEED_FACES: Record<DisplayUnits["speed"], Layer> = {
  kt: { type: "image", asset: "asi_face" },
  kmh: { type: "dial", dial: AIRSPEED_KMH },
  mph: { type: "dial", dial: AIRSPEED_MPH },
  mps: { type: "dial", dial: AIRSPEED_MPS },
};

export const airspeedIndicator: Instrument = {
  title: "Airspeed Indicator",
  size: SIZE,
  signals: ["airspeed"],
  layers: (values, { units }) => {
    const airspeed = values.airspeed ?? 0;
    const rotate =
      units.speed === "mps"
        ? airspeedMpsAngle(toDisplay("speed", units, airspeed))
        : airspeedAngle(airspeed);
    return [
      AIRSPEED_FACES[units.speed],
      { type: "image", asset: "asi_hand", rotate, ...CENTER },
      { type: "image", asset: "asi_case" },
    ];
  },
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
  layers: (values, { units }) => {
    const climbRate = values.climbRate ?? 0;
    const metric = units.climb === "mps";
    const rotate = metric
      ? climbMpsAngle(toDisplay("climb", units, climbRate))
      : clamp(climbRate, -2000, 2000) * 0.086;
    return [
      metric ? { type: "dial", dial: CLIMB_MPS } : { type: "image", asset: "vsi_face" },
      { type: "image", asset: "vsi_hand", rotate, ...CENTER },
      { type: "image", asset: "vsi_case" },
    ];
  },
};
