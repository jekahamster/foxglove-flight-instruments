// Ported from qfi_EADI in QFlightinstruments. Layers are listed in the original's z order.
import { clamp, cosDeg, formatHeading, sinDeg } from "./math";
import { CHAR_ADVANCE, LIME, MAGENTA, MEDIUM, SMALL, WHITE, XSMALL, text } from "./text";
import { DisplayOptions, Instrument, Layer } from "./types";
import { Values } from "../signals/signals";

const PIX_PER_DEG = 3;
const PIX_PER_FT = 0.15;
const PIX_PER_KT = 1.5;
/** Vertical position of the current value on the speed and altitude tapes. */
const TAPE_Y = 125;
const MARKER_Y = 124.5;

const HG_TO_MB = 33.8638866667;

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

/** Labels at multiples of `step` that are within `range` of the current value. */
function tapeLabels(value: number, step: number, range: number, pixPerUnit: number) {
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

function tapeLayers(values: Values): Layer[] {
  const altitude = clamp(values.altitude ?? 0, 0, 99999);
  const airspeed = clamp(values.airspeed ?? 0, 0, 9999);
  const layers: Layer[] = [
    { type: "image", asset: "eadi_alt_back", x: 231, y: 37.5 },
    { type: "image", asset: "eadi_asi_back", x: 25, y: 37.5 },
    { type: "image", asset: "eadi_vsi_scale", x: 275, y: 50 },
  ];

  const altitudeDelta = PIX_PER_FT * altitude;
  const [altScale1, altScale2] = tapeOffsets(altitudeDelta);
  layers.push(
    { type: "image", asset: "eadi_alt_scale", x: 231, y: -174.5 + altScale1 },
    { type: "image", asset: "eadi_alt_scale", x: 231, y: -474.5 + altScale2 },
  );
  for (const label of tapeLabels(altitude, 500, 700, PIX_PER_FT)) {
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

  const airspeedDelta = PIX_PER_KT * airspeed;
  const [asiScale1, asiScale2] = tapeOffsets(airspeedDelta);
  layers.push(
    { type: "image", asset: "eadi_asi_scale", x: 56, y: -174.5 + asiScale1 },
    { type: "image", asset: "eadi_asi_scale", x: 56, y: -474.5 + asiScale2 },
  );
  for (const label of tapeLabels(airspeed, 20, 70, PIX_PER_KT)) {
    if (label.value >= 0) {
      layers.push(text(String(label.value).padStart(3), 40, label.y, SMALL, WHITE));
    }
  }
  if (values.vfe != undefined) {
    const height = PIX_PER_KT * clamp(values.vfe, 0, 9999);
    layers.push({ type: "rect", x: 59.5, y: MARKER_Y - height + airspeedDelta, width: 1, height });
  }
  if (values.vne != undefined) {
    const vneDelta = PIX_PER_KT * (airspeed - clamp(values.vne, 0, 9999));
    layers.push({ type: "image", asset: "eadi_asi_vne", x: 56, y: -174.5 + vneDelta });
  }
  return layers;
}

function headingAndBugLayers(values: Values): Layer[] {
  const heading = values.heading ?? 0;
  const { selAltitude, selAirspeed, selHeading } = values;
  const layers: Layer[] = [
    { type: "image", asset: "eadi_hsi_back", x: 0, y: 210 },
    { type: "image", asset: "eadi_hsi_face", x: 38, y: 233, rotate: -heading, cx: 112, cy: 112 },
  ];
  if (selAltitude != undefined) {
    const altitude = clamp(values.altitude ?? 0, 0, 99999);
    const delta = PIX_PER_FT * (altitude - clamp(selAltitude, 0, 99999));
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
    const delta = PIX_PER_KT * (airspeed - clamp(selAirspeed, 0, 9999));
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

function formatPressure(inHg: number, mode: DisplayOptions["pressureMode"]): string {
  switch (mode) {
    case "STD":
      return "STD";
    case "MB":
      return `${(inHg * HG_TO_MB).toFixed(0)} MB`;
    case "IN":
      return `${inHg.toFixed(2)} IN`;
  }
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
  if (options.pressureMode === "STD" || values.pressure != undefined) {
    const label = formatPressure(values.pressure ?? 29.92, options.pressureMode);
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

function climbBar(climbRate: number): Layer {
  const height = climbBarLength(climbRate);
  return {
    type: "rect",
    x: 285,
    y: climbRate > 0 ? MARKER_Y - height : MARKER_Y,
    width: 4,
    height,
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
  layers: (values, options) => [
    { type: "image", asset: "eadi_back" },
    ...attitudeLayers(values),
    ...tapeLayers(values),
    ...headingAndBugLayers(values),
    ...readoutLayers(values, options),
    climbBar(values.climbRate ?? 0),
  ],
};
