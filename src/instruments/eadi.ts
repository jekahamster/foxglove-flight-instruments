// Ported from qfi_EADI in QFlightinstruments. Layers are listed in the original's z order.
import { EADI_CLIMB_MPS, climbBarLengthMps } from "./faces";
import { clamp, cosDeg, formatHeading, sinDeg } from "./math";
import { CHAR_ADVANCE, LIME, MAGENTA, MEDIUM, SMALL, WHITE, XSMALL, text } from "./text";
import { DisplayOptions, Instrument, Layer } from "./types";
import { DisplayUnits, displayUnit, toDisplay } from "../signals/displayUnits";
import { Values } from "../signals/signals";

const PIX_PER_DEG = 3;
/** The tape images have a mark every 15 px; `step` is the distance between two numbers. */
type Tape = { step: number; pixPerUnit: number };
const ALTITUDE_TAPES: Record<DisplayUnits["altitude"], Tape> = {
  ft: { step: 500, pixPerUnit: 0.15 },
  m: { step: 100, pixPerUnit: 0.75 },
};
const SPEED_TAPES: Record<DisplayUnits["speed"], Tape> = {
  kt: { step: 20, pixPerUnit: 1.5 },
  kmh: { step: 40, pixPerUnit: 0.75 },
  mph: { step: 20, pixPerUnit: 1.5 },
  mps: { step: 10, pixPerUnit: 3 },
};
/** Vertical position of the current value on the speed and altitude tapes. */
const TAPE_Y = 125;
const MARKER_Y = 124.5;

const FLIGHT_MODES = ["", "FD", "CMD"];
const SPEED_MODES = ["", "FMC SPD"];
/** [active, armed] annunciations, indexed by mode. */
const LNAV_MODES = [
  ["", ""],
  ["HDG SEL", ""],
  ["VOR/LOC", ""],
  ["HDG SEL", "VOR/LOC"],
  ["APR", ""],
  ["APR", "APR"],
  ["BC", ""],
  ["BC", "BC"],
];
const VNAV_MODES = [
  ["", ""],
  ["ALT", ""],
  ["IAS", ""],
  ["VS", ""],
  ["ALT SEL", ""],
  ["GS PATH", ""],
  ["GS PATH", "GS PATH"],
];

/** Vertical offsets of two stacked 300 px scale images, so the tape repeats seamlessly. */
function tapeOffsets(delta: number): [number, number] {
  const wrap = (limit: number) =>
    delta > limit ? delta - 600 * Math.ceil((delta - limit) / 600) : delta;
  return [wrap(374.5), wrap(674.5)];
}

/** Labels at multiples of `step` that are near enough to the current value to be visible. */
function tapeLabels(value: number, { step, pixPerUnit }: Tape) {
  const range = 105 / pixPerUnit;
  const labels: { value: number; y: number }[] = [];
  for (let n = Math.ceil((value - range) / step); n * step <= value + range; n++) {
    labels.push({ value: n * step, y: TAPE_Y + (value - n * step) * pixPerUnit });
  }
  return labels;
}

function attitudeLayers(values: Values): Layer[] {
  const roll = clamp(values.roll ?? 0, -180, 180);
  const pitch = clamp(values.pitch ?? 0, -90, 90);
  const sin = sinDeg(roll);
  const cos = cosDeg(roll);
  const delta = PIX_PER_DEG * pitch;
  const backDelta = clamp(delta, -52.5, 52.5);
  const slip = (-20 * clamp(values.slipSkid ?? 0, -15, 15)) / 15;

  const layers: Layer[] = [
    {
      type: "image",
      asset: "eadi_adi_back",
      x: 45 + backDelta * sin,
      y: -85 + backDelta * cos,
      rotate: -roll,
      cx: 105,
      cy: 210,
    },
    {
      type: "image",
      asset: "eadi_adi_ladd",
      x: 110 + delta * sin,
      y: -175 + delta * cos,
      rotate: -roll,
      cx: 40,
      cy: 300,
    },
    { type: "image", asset: "eadi_adi_roll", x: 45, y: 20, rotate: -roll, cx: 105, cy: 105 },
    {
      type: "image",
      asset: "eadi_adi_slip",
      x: 145.5 + slip * cos,
      y: 68 - slip * sin,
      rotate: -roll,
      cx: 4.5,
      cy: 57,
    },
  ];

  const { aoa, sideslip, locDeviation, gsDeviation, fdRoll, fdPitch } = values;
  if (aoa != undefined || sideslip != undefined) {
    const alpha = clamp(aoa ?? 0, -15, 15);
    const beta = clamp(sideslip ?? 0, -10, 10);
    const position = { x: 135 + PIX_PER_DEG * beta, y: 113 - PIX_PER_DEG * alpha };
    layers.push({ type: "image", asset: "eadi_adi_fpm", ...position });
    // Crossed out when the flight path is outside the displayable range.
    if (alpha !== (aoa ?? 0) || beta !== (sideslip ?? 0)) {
      layers.push({ type: "image", asset: "eadi_adi_fpmx", ...position });
    }
  }
  if (locDeviation != undefined) {
    const x = 145 + 50 * clamp(locDeviation, -1, 1);
    layers.push({ type: "image", asset: "eadi_adi_doth", x, y: 188 });
  }
  if (gsDeviation != undefined) {
    const y = 120 - 50 * clamp(gsDeviation, -1, 1);
    layers.push({ type: "image", asset: "eadi_adi_dotv", x: 213, y });
  }
  if (fdRoll != undefined || fdPitch != undefined) {
    const fdDelta = PIX_PER_DEG * clamp(pitch - clamp(fdPitch ?? pitch, -90, 90), -17, 17);
    layers.push({
      type: "image",
      asset: "eadi_adi_fd",
      x: 107 + fdDelta * sin,
      y: 124.5 + fdDelta * cos,
      rotate: clamp(fdRoll ?? roll, -180, 180) - roll,
      cx: 43,
      cy: 0.5,
    });
  }
  if (locDeviation != undefined) {
    layers.push({ type: "image", asset: "eadi_adi_scaleh" });
  }
  if (gsDeviation != undefined) {
    layers.push({ type: "image", asset: "eadi_adi_scalev" });
  }
  layers.push(
    { type: "image", asset: "eadi_adi_mask" },
    {
      type: "image",
      asset: "eadi_adi_turn",
      x: 142.5 + (55 * clamp(values.turnRate ?? 0, -6, 6)) / 6,
      y: 206,
    },
  );
  return layers;
}

function tapeLayers(values: Values, units: DisplayUnits): Layer[] {
  const altitudeTape = ALTITUDE_TAPES[units.altitude];
  const speedTape = SPEED_TAPES[units.speed];
  const altitude = clamp(values.altitude ?? 0, 0, 99999);
  const airspeed = clamp(values.airspeed ?? 0, 0, 9999);
  const layers: Layer[] = [
    { type: "image", asset: "eadi_alt_back", x: 231, y: 37.5 },
    { type: "image", asset: "eadi_asi_back", x: 25, y: 37.5 },
    units.climb === "mps"
      ? { type: "dial", dial: EADI_CLIMB_MPS, x: 275, y: 50 }
      : { type: "image", asset: "eadi_vsi_scale", x: 275, y: 50 },
  ];

  const altitudeDelta = altitudeTape.pixPerUnit * altitude;
  const [altScale1, altScale2] = tapeOffsets(altitudeDelta);
  layers.push(
    { type: "image", asset: "eadi_alt_scale", x: 231, y: -174.5 + altScale1 },
    { type: "image", asset: "eadi_alt_scale", x: 231, y: -474.5 + altScale2 },
  );
  for (const label of tapeLabels(altitude, altitudeTape)) {
    if (label.value > 0) {
      layers.push(text(String(label.value).padStart(5), 253, label.y, SMALL, WHITE));
    }
  }
  layers.push({
    type: "image",
    asset: "eadi_alt_ground",
    x: 231.5,
    y: MARKER_Y + Math.min(altitudeDelta, 100),
  });
  if (values.stall != undefined && values.stall !== 0) {
    layers.push({ type: "image", asset: "eadi_adi_stall", x: 122, y: 91 });
  }

  const airspeedDelta = speedTape.pixPerUnit * airspeed;
  const [asiScale1, asiScale2] = tapeOffsets(airspeedDelta);
  layers.push(
    { type: "image", asset: "eadi_asi_scale", x: 56, y: -174.5 + asiScale1 },
    { type: "image", asset: "eadi_asi_scale", x: 56, y: -474.5 + asiScale2 },
  );
  for (const label of tapeLabels(airspeed, speedTape)) {
    if (label.value >= 0) {
      layers.push(text(String(label.value).padStart(3), 40, label.y, SMALL, WHITE));
    }
  }
  if (values.vfe != undefined) {
    const height = speedTape.pixPerUnit * clamp(values.vfe, 0, 9999);
    layers.push({ type: "rect", x: 59.5, y: MARKER_Y - height + airspeedDelta, width: 1, height });
  }
  if (values.vne != undefined) {
    const vneDelta = speedTape.pixPerUnit * (airspeed - clamp(values.vne, 0, 9999));
    layers.push({ type: "image", asset: "eadi_asi_vne", x: 56, y: -174.5 + vneDelta });
  }
  return layers;
}

function headingAndBugLayers(values: Values, units: DisplayUnits): Layer[] {
  const heading = values.heading ?? 0;
  const { selAltitude, selAirspeed, selHeading } = values;
  const layers: Layer[] = [
    { type: "image", asset: "eadi_hsi_back", x: 0, y: 210 },
    { type: "image", asset: "eadi_hsi_face", x: 38, y: 233, rotate: -heading, cx: 112, cy: 112 },
  ];
  if (selAltitude != undefined) {
    const altitude = clamp(values.altitude ?? 0, 0, 99999);
    const delta =
      ALTITUDE_TAPES[units.altitude].pixPerUnit * (altitude - clamp(selAltitude, 0, 99999));
    layers.push({
      type: "image",
      asset: "eadi_alt_bug",
      x: 225,
      y: 110 + clamp(delta, -85, 85),
    });
  }
  if (selHeading != undefined) {
    layers.push({
      type: "image",
      asset: "eadi_hsi_bug",
      x: 38,
      y: 233,
      rotate: selHeading - heading,
      cx: 112,
      cy: 112,
    });
  }
  layers.push(
    { type: "image", asset: "eadi_mask" },
    { type: "image", asset: "eadi_alt_frame", x: 225, y: 110 },
  );
  if (selAirspeed != undefined) {
    const airspeed = clamp(values.airspeed ?? 0, 0, 9999);
    const delta = SPEED_TAPES[units.speed].pixPerUnit * (airspeed - clamp(selAirspeed, 0, 9999));
    layers.push({
      type: "image",
      asset: "eadi_asi_bug",
      x: 0,
      y: 110 + clamp(delta, -85, 85),
    });
  }
  layers.push(
    { type: "image", asset: "eadi_asi_frame", x: 0, y: 110 },
    { type: "image", asset: "eadi_hsi_marks", x: 134, y: 217 },
  );
  return layers;
}

export function formatMach(mach: number): string {
  const value = clamp(mach, 0, 99.9);
  const thousandths = Math.round(value * 1000);
  if (thousandths < 1000) {
    return `.${String(thousandths).padStart(3, "0")}`;
  }
  return value < 10 ? value.toFixed(2) : value.toFixed(1);
}

function formatPressure(inHg: number, { units }: DisplayOptions): string {
  return units.pressure === "hpa"
    ? `${toDisplay("pressure", units, inHg).toFixed(0)} HPA`
    : `${inHg.toFixed(2)} IN`;
}

function readoutLayers(values: Values, options: DisplayOptions): Layer[] {
  const { selAltitude, selAirspeed, mach } = values;
  const altitude = clamp(values.altitude ?? 0, 0, 99999);
  const airspeed = clamp(values.airspeed ?? 0, 0, 9999);
  const layers: Layer[] = [
    text(altitude.toFixed(0).padStart(5), 254, 126, MEDIUM, WHITE),
    text(airspeed.toFixed(0).padStart(3), 40, 126, MEDIUM, WHITE),
    text(formatHeading(values.heading ?? 0), 149.5, 225.5, MEDIUM, WHITE),
  ];
  // Named on the display, so that a reading cannot be mistaken for one in another unit.
  const unitName = (quantity: "altitude" | "speed") =>
    displayUnit(quantity, options.units).short.toUpperCase();
  layers.push(
    text(unitName("altitude"), 251, 243, XSMALL, WHITE),
    text(unitName("speed"), 43, 243, XSMALL, WHITE),
    text(options.units.climb === "mps" ? "M/S" : "FPM", 284.5, 211, XSMALL, WHITE),
  );
  if (options.stdPressure || values.pressure != undefined) {
    const label = options.stdPressure ? "STD" : formatPressure(values.pressure ?? 29.92, options);
    layers.push(text(label, 254, 225, MEDIUM, LIME));
  }
  if (selAltitude != undefined) {
    const label = clamp(selAltitude, 0, 99999).toFixed(0).padStart(5);
    layers.push(text(label, 250, 27, MEDIUM, MAGENTA));
  }
  if (selAirspeed != undefined) {
    const label = clamp(selAirspeed, 0, 9999).toFixed(0).padStart(3);
    // The original positions this using the width of the four character Mach readout.
    layers.push(text(label, 47 - (MEDIUM * CHAR_ADVANCE) / 2, 27, MEDIUM, MAGENTA));
  }
  if (mach != undefined) {
    layers.push(text(formatMach(mach), 43, 225, MEDIUM, WHITE));
  }

  const [lnav, lnavArmed] = LNAV_MODES[values.lnavMode ?? 0] ?? ["", ""];
  const [vnav, vnavArmed] = VNAV_MODES[values.vnavMode ?? 0] ?? ["", ""];
  layers.push(
    text(FLIGHT_MODES[values.flightMode ?? 0] ?? "", 150, 42, MEDIUM, LIME),
    text(SPEED_MODES[values.speedMode ?? 0] ?? "", 100, 12, XSMALL, LIME),
    text(lnav ?? "", 150, 12, XSMALL, LIME),
    text(vnav ?? "", 200, 12, XSMALL, LIME),
    text(lnavArmed ?? "", 150, 22, XSMALL, WHITE),
    text(vnavArmed ?? "", 200, 22, XSMALL, WHITE),
  );
  return layers.filter((layer) => layer.type !== "text" || layer.text !== "");
}

/** Length of the vertical speed bar, whose scale is compressed at higher rates. */
export function climbBarLength(feetPerMinute: number): number {
  const rate = Math.min(Math.abs(feetPerMinute) / 1000, 6.8);
  if (rate <= 1) {
    return 30 * rate;
  } else if (rate <= 2) {
    return 30 + 20 * (rate - 1);
  }
  return 50 + 5 * (rate - 2);
}

function climbBar(climbRate: number, units: DisplayUnits): Layer {
  const height =
    units.climb === "mps"
      ? climbBarLengthMps(toDisplay("climb", units, climbRate))
      : climbBarLength(climbRate);
  return {
    type: "rect",
    x: 285,
    y: climbRate > 0 ? MARKER_Y - height : MARKER_Y,
    width: 4,
    height,
  };
}

/** The values on the tapes, converted once so that everything below works in one unit. */
function displayedValues(values: Values, units: DisplayUnits): Values {
  const convert = (quantity: "altitude" | "speed", value: number | undefined) =>
    value == undefined ? undefined : toDisplay(quantity, units, value);
  return {
    ...values,
    altitude: convert("altitude", values.altitude),
    selAltitude: convert("altitude", values.selAltitude),
    airspeed: convert("speed", values.airspeed),
    selAirspeed: convert("speed", values.selAirspeed),
    vfe: convert("speed", values.vfe),
    vne: convert("speed", values.vne),
  };
}

export const eadi: Instrument = {
  title: "EADI",
  size: 300,
  signals: [
    "roll",
    "pitch",
    "heading",
    "airspeed",
    "altitude",
    "climbRate",
    "turnRate",
    "slipSkid",
    "pressure",
    "mach",
    "aoa",
    "sideslip",
    "selAltitude",
    "selAirspeed",
    "selHeading",
    "fdRoll",
    "fdPitch",
    "locDeviation",
    "gsDeviation",
    "vfe",
    "vne",
    "stall",
    "flightMode",
    "speedMode",
    "lnavMode",
    "vnavMode",
  ],
  layers: (stored, options) => {
    const { units } = options;
    const values = displayedValues(stored, units);
    return [
      { type: "image", asset: "eadi_back" },
      ...attitudeLayers(values),
      ...tapeLayers(values, units),
      ...headingAndBugLayers(values, units),
      ...readoutLayers(values, options),
      climbBar(stored.climbRate ?? 0, units),
    ];
  },
};
