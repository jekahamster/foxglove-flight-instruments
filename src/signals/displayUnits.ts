/** Units the instruments can be drawn in. Signals are stored in the first unit of each list. */
import { Quantity } from "./units";

type DisplayUnit<Id extends string> = {
  id: Id;
  label: string;
  /** As printed in readouts. */
  short: string;
  /** How many of this unit make one of the stored unit. */
  factor: number;
};

const list = <Id extends string>(...units: DisplayUnit<Id>[]): readonly DisplayUnit<Id>[] => units;

export const DISPLAY_UNITS = {
  altitude: list(
    { id: "ft", label: "Feet", short: "ft", factor: 1 },
    { id: "m", label: "Metres", short: "m", factor: 0.3048 },
  ),
  speed: list(
    { id: "kt", label: "Knots", short: "kt", factor: 1 },
    { id: "kmh", label: "km/h", short: "km/h", factor: 1.852 },
    { id: "mph", label: "mph", short: "mph", factor: 1.852 / 1.609344 },
    { id: "mps", label: "m/s (drones)", short: "m/s", factor: 1852 / 3600 },
  ),
  climb: list(
    { id: "fpm", label: "ft/min", short: "ft/min", factor: 1 },
    { id: "mps", label: "m/s", short: "m/s", factor: 0.3048 / 60 },
  ),
  pressure: list(
    { id: "inhg", label: "inHg", short: "inHg", factor: 1 },
    { id: "hpa", label: "hPa (mbar)", short: "hPa", factor: 33.8638866667 },
  ),
  distance: list(
    { id: "nm", label: "Nautical miles", short: "NM", factor: 1 },
    { id: "km", label: "Kilometres", short: "km", factor: 1.852 },
  ),
};

export type DisplayQuantity = keyof typeof DISPLAY_UNITS;
export type DisplayUnits = {
  [Q in DisplayQuantity]: (typeof DISPLAY_UNITS)[Q][number]["id"];
};

export const DISPLAY_QUANTITIES = Object.keys(DISPLAY_UNITS) as DisplayQuantity[];

export type UnitSystem = { id: string; label: string; units: DisplayUnits };

export const UNIT_SYSTEMS: readonly UnitSystem[] = [
  {
    id: "us",
    label: "US (ft, kt, ft/min, inHg)",
    units: { altitude: "ft", speed: "kt", climb: "fpm", pressure: "inhg", distance: "nm" },
  },
  {
    id: "eu",
    label: "Europe, powered aircraft (ft, kt, ft/min, hPa)",
    units: { altitude: "ft", speed: "kt", climb: "fpm", pressure: "hpa", distance: "nm" },
  },
  {
    id: "metric",
    label: "Europe, metric / gliders (m, km/h, m/s, hPa)",
    units: { altitude: "m", speed: "kmh", climb: "mps", pressure: "hpa", distance: "km" },
  },
  {
    id: "drone",
    label: "Drone, metric (m, m/s, m/s, hPa)",
    units: { altitude: "m", speed: "mps", climb: "mps", pressure: "hpa", distance: "km" },
  },
];

export const DEFAULT_UNITS: DisplayUnits = UNIT_SYSTEMS[0]!.units;

export function isDisplayQuantity(quantity: Quantity): quantity is DisplayQuantity {
  return quantity in DISPLAY_UNITS;
}

/** The unit selected for a quantity. */
export function displayUnit(quantity: DisplayQuantity, units: DisplayUnits): DisplayUnit<string> {
  const options: readonly DisplayUnit<string>[] = DISPLAY_UNITS[quantity];
  return options.find((unit) => unit.id === units[quantity]) ?? options[0]!;
}

/** Converts a stored value to the unit selected for display. */
export function toDisplay(quantity: DisplayQuantity, units: DisplayUnits, value: number): number {
  return value * displayUnit(quantity, units).factor;
}

/** Drops anything unknown, e.g. from a hand-edited layout. */
export function parseDisplayUnits(
  value: Record<string, unknown>,
  defaults: DisplayUnits,
): DisplayUnits {
  const known = DISPLAY_QUANTITIES.filter((quantity) =>
    DISPLAY_UNITS[quantity].some((unit) => unit.id === value[quantity]),
  );
  return {
    ...defaults,
    ...Object.fromEntries(known.map((quantity) => [quantity, value[quantity]])),
  };
}

export function findUnitSystem(units: DisplayUnits): UnitSystem | undefined {
  return UNIT_SYSTEMS.find((system) =>
    DISPLAY_QUANTITIES.every((quantity) => system.units[quantity] === units[quantity]),
  );
}
