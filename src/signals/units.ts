/**
 * Conversions from message values to the units the instruments are drawn in.
 *
 * Sign conventions of the instruments: roll + right wing down, pitch + nose up, heading clockwise
 * from north, turn rate + right, climb + up, slip + ball right.
 */
export type Quantity =
  | "roll"
  | "pitch"
  | "heading"
  | "angle"
  | "altitude"
  | "speed"
  | "climb"
  | "rate"
  | "slip"
  | "pressure"
  | "distance"
  | "ratio"
  | "number"
  | "flag"
  | "mode";

export type Unit = {
  id: string;
  label: string;
  convert: (raw: unknown) => number | undefined;
};

const DEG = 180 / Math.PI;
const G = 9.80665;
const FT_PER_M = 1 / 0.3048;
const KT_PER_MPS = 3600 / 1852;

function toNumber(raw: unknown): number | undefined {
  if (typeof raw === "number" || typeof raw === "bigint" || typeof raw === "boolean") {
    const value = Number(raw);
    return Number.isFinite(value) ? value : undefined;
  }
  return undefined;
}

function toNumberList(raw: unknown): number[] | undefined {
  if (!Array.isArray(raw) && !ArrayBuffer.isView(raw)) {
    return undefined;
  }
  return Array.from(raw as unknown as ArrayLike<unknown>, (item) => toNumber(item) ?? NaN);
}

/** A number, or the magnitude of an `{x, y, z}` / `[x, y, z]` velocity vector. */
function toMagnitude(raw: unknown): number | undefined {
  const scalar = toNumber(raw);
  if (scalar != undefined) {
    return scalar;
  }
  let list = toNumberList(raw);
  if (!list && typeof raw === "object" && raw != undefined && "x" in raw && "y" in raw) {
    const { x, y, z = 0 } = raw as { x: unknown; y: unknown; z?: unknown };
    list = [x, y, z].map((item) => toNumber(item) ?? NaN);
  }
  return list && list.length > 0 ? toNumber(Math.hypot(...list)) : undefined;
}

type Euler = { roll: number; pitch: number; yaw: number };

/** Accepts `{x, y, z, w}` or a PX4 style `[w, x, y, z]` array; returns ZYX Euler angles in degrees. */
export function quaternionToEuler(raw: unknown): Euler | undefined {
  let wxyz = toNumberList(raw);
  if (!wxyz && typeof raw === "object" && raw != undefined) {
    const q = raw as Record<string, unknown>;
    wxyz = [q.w, q.x, q.y, q.z].map((item) => toNumber(item) ?? NaN);
  }
  if (wxyz?.length !== 4) {
    return undefined;
  }
  const norm = Math.hypot(...wxyz);
  if (!Number.isFinite(norm) || norm < 1e-6) {
    return undefined;
  }
  const [w, x, y, z] = wxyz.map((item) => item / norm) as [number, number, number, number];
  return {
    roll: DEG * Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y)),
    pitch: DEG * Math.asin(Math.max(-1, Math.min(1, 2 * (w * y - z * x)))),
    yaw: DEG * Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z)),
  };
}

function scaled(id: string, label: string, factor: number, offset = 0): Unit {
  return {
    id,
    label,
    convert: (raw) => {
      const value = toNumber(raw);
      return value == undefined ? undefined : value * factor + offset;
    },
  };
}

function speed(id: string, label: string, factor: number): Unit {
  return {
    id,
    label,
    convert: (raw) => {
      const value = toMagnitude(raw);
      return value == undefined ? undefined : value * factor;
    },
  };
}

function quaternion(id: string, label: string, pick: (euler: Euler) => number): Unit {
  return {
    id,
    label,
    convert: (raw) => {
      const euler = quaternionToEuler(raw);
      return euler && pick(euler);
    },
  };
}

function slipFromAcceleration(id: string, label: string, sign: number): Unit {
  return {
    id,
    label,
    convert: (raw) => {
      const value = toNumber(raw);
      return value == undefined ? undefined : DEG * Math.atan((sign * value) / G);
    },
  };
}

const QUAT_NED = "Quaternion, FRD to NED (PX4)";
const QUAT_ENU = "Quaternion, FLU to ENU (ROS)";
const RAW = "As is (no conversion)";

/** Units selectable for each quantity. The first is the default. */
export const UNITS: Record<Quantity, readonly Unit[]> = {
  roll: [
    scaled("deg", "Degrees", 1),
    scaled("rad", "Radians", DEG),
    quaternion("quat_enu", QUAT_ENU, (e) => e.roll),
    quaternion("quat_ned", QUAT_NED, (e) => e.roll),
  ],
  pitch: [
    scaled("deg", "Degrees, + nose up", 1),
    scaled("rad", "Radians, + nose up", DEG),
    scaled("deg_down", "Degrees, + nose down (ROS)", -1),
    scaled("rad_down", "Radians, + nose down (ROS)", -DEG),
    quaternion("quat_enu", QUAT_ENU, (e) => -e.pitch),
    quaternion("quat_ned", QUAT_NED, (e) => e.pitch),
  ],
  heading: [
    scaled("deg", "Degrees, clockwise from north", 1),
    scaled("rad", "Radians, clockwise from north", DEG),
    scaled("deg_enu", "Degrees, ENU yaw (ROS)", -1, 90),
    scaled("rad_enu", "Radians, ENU yaw (ROS)", -DEG, 90),
    scaled("cdeg", "Centidegrees (MAVLink)", 0.01),
    quaternion("quat_enu", QUAT_ENU, (e) => 90 - e.yaw),
    quaternion("quat_ned", QUAT_NED, (e) => e.yaw),
  ],
  angle: [scaled("deg", "Degrees", 1), scaled("rad", "Radians", DEG)],
  altitude: [
    scaled("ft", "Feet", 1),
    scaled("m", "Metres", FT_PER_M),
    scaled("m_down", "Metres, + down (NED z)", -FT_PER_M),
    scaled("mm", "Millimetres (MAVLink)", FT_PER_M / 1000),
    scaled("raw", RAW, 1),
  ],
  speed: [
    speed("kt", "Knots", 1),
    speed("mps", "m/s", KT_PER_MPS),
    speed("kmh", "km/h", 1 / 1.852),
    speed("mph", "mph", 1.609344 / 1.852),
    speed("raw", RAW, 1),
  ],
  climb: [
    scaled("fpm", "ft/min", 1),
    scaled("mps", "m/s", 60 * FT_PER_M),
    scaled("mps_down", "m/s, + down (NED vz)", -60 * FT_PER_M),
    scaled("raw", RAW, 1),
  ],
  rate: [
    scaled("dps", "deg/s, + right", 1),
    scaled("rps", "rad/s, + right (FRD z)", DEG),
    scaled("dps_left", "deg/s, + left (FLU z)", -1),
    scaled("rps_left", "rad/s, + left (FLU z, ROS)", -DEG),
  ],
  slip: [
    scaled("deg", "Degrees, + ball right", 1),
    scaled("rad", "Radians, + ball right", DEG),
    slipFromAcceleration("accel_flu", "Lateral accel. m/s², + left (FLU y, ROS)", 1),
    slipFromAcceleration("accel_frd", "Lateral accel. m/s², + right (FRD y, PX4)", -1),
  ],
  pressure: [
    scaled("inhg", "inHg", 1),
    scaled("hpa", "hPa / mbar", 1 / 33.8638866667),
    scaled("pa", "Pa", 1 / 3386.38866667),
  ],
  distance: [
    scaled("nm", "Nautical miles", 1),
    scaled("m", "Metres", 1 / 1852),
    scaled("km", "Kilometres", 1 / 1.852),
    scaled("raw", RAW, 1),
  ],
  ratio: [scaled("unit", "-1 to 1", 1), scaled("percent", "-100 to 100 %", 0.01)],
  number: [scaled("number", "Number", 1)],
  flag: [scaled("flag", "Boolean / non-zero", 1)],
  mode: [scaled("index", "Mode index", 1)],
};

export function findUnit(quantity: Quantity, id: string | undefined): Unit {
  const units = UNITS[quantity];
  return units.find((unit) => unit.id === id) ?? units[0]!;
}
