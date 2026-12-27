import { Quantity } from "./units";

type SignalDef = { label: string; quantity: Quantity; unit?: string; help?: string };

/** Every input an instrument can display. Values are always in the unit named here. */
export const SIGNALS = {
  roll: { label: "Roll", quantity: "roll", unit: "deg" },
  pitch: { label: "Pitch", quantity: "pitch", unit: "deg" },
  heading: { label: "Heading", quantity: "heading", unit: "deg" },
  altitude: { label: "Altitude", quantity: "altitude", unit: "ft" },
  airspeed: {
    label: "Airspeed",
    quantity: "speed",
    unit: "kt",
    help: "A number, or a velocity vector whose magnitude is shown",
  },
  climbRate: { label: "Climb rate", quantity: "climb", unit: "ft/min" },
  turnRate: { label: "Turn rate", quantity: "rate", unit: "deg/s" },
  slipSkid: { label: "Slip / skid", quantity: "slip", unit: "deg", help: "Full scale is 15 deg" },
  pressure: { label: "Altimeter setting", quantity: "pressure", unit: "inHg" },
  mach: { label: "Mach number", quantity: "number" },
  aoa: { label: "Angle of attack", quantity: "angle", unit: "deg" },
  sideslip: { label: "Sideslip", quantity: "angle", unit: "deg" },
  selAltitude: { label: "Selected altitude", quantity: "altitude", unit: "ft" },
  selAirspeed: { label: "Selected airspeed", quantity: "speed", unit: "kt" },
  selHeading: { label: "Selected heading", quantity: "heading", unit: "deg" },
  fdRoll: { label: "Flight director roll", quantity: "roll", unit: "deg" },
  fdPitch: { label: "Flight director pitch", quantity: "pitch", unit: "deg" },
  locDeviation: { label: "Localizer deviation", quantity: "ratio", unit: "-1..1" },
  gsDeviation: { label: "Glideslope deviation", quantity: "ratio", unit: "-1..1" },
  vfe: { label: "Vfe", quantity: "speed", unit: "kt" },
  vne: { label: "Vne", quantity: "speed", unit: "kt" },
  stall: { label: "Stall warning", quantity: "flag" },
  flightMode: { label: "Flight mode", quantity: "mode", help: "0 off, 1 FD, 2 CMD" },
  speedMode: { label: "Speed mode", quantity: "mode", help: "0 off, 1 FMC SPD" },
  lnavMode: {
    label: "LNAV mode",
    quantity: "mode",
    help: "0 off, 1 HDG, 2 NAV, 3 NAV armed, 4 APR, 5 APR armed, 6 BC, 7 BC armed",
  },
  vnavMode: {
    label: "VNAV mode",
    quantity: "mode",
    help: "0 off, 1 ALT, 2 IAS, 3 VS, 4 ALT SEL, 5 GS, 6 GS armed",
  },
  course: { label: "Course", quantity: "heading", unit: "deg" },
  bearing: { label: "Bearing", quantity: "heading", unit: "deg" },
  courseDeviation: { label: "Course deviation", quantity: "ratio", unit: "-1..1" },
  cdi: { label: "TO / FROM flag", quantity: "mode", help: "0 off, 1 TO, 2 FROM" },
  distance: { label: "Distance", quantity: "distance", unit: "NM" },
} as const satisfies Record<string, SignalDef>;

export type SignalId = keyof typeof SIGNALS;
export type Values = Partial<Record<SignalId, number>>;

export function getSignal(id: SignalId): SignalDef {
  return SIGNALS[id];
}
