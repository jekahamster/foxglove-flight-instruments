import { DEFAULT_UNITS, DisplayUnits, parseDisplayUnits } from "./displayUnits";
import { SIGNALS, SignalId } from "./signals";

export type SignalConfig = {
  /** Message path to read. Takes precedence over `constant`. */
  path?: string;
  /** Id of the unit the message value is in; see UNITS. */
  unit?: string;
  /** Fixed value, in the unit named in SIGNALS whatever the display unit is. */
  constant?: number;
};

export type SignalConfigs = Partial<Record<SignalId, SignalConfig>>;

export type PanelConfig = {
  signals: SignalConfigs;
  /** Animate the instrument with synthetic data instead of messages. */
  demo: boolean;
  /** Seconds without a message before a signal is flagged; 0 disables the check. */
  staleTimeout: number;
  /** Units the instruments are drawn in. */
  units: DisplayUnits;
  /** Show STD instead of the altimeter setting. */
  stdPressure: boolean;
};

export const DEFAULT_CONFIG: PanelConfig = {
  signals: {},
  demo: false,
  staleTimeout: 2,
  units: DEFAULT_UNITS,
  stdPressure: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value != undefined && !Array.isArray(value);
}

/** Layouts are user-editable JSON, so anything malformed falls back to its default. */
export function parseConfig(state: unknown): PanelConfig {
  if (!isRecord(state)) {
    return DEFAULT_CONFIG;
  }
  const signals: SignalConfigs = {};
  if (isRecord(state.signals)) {
    for (const [id, value] of Object.entries(state.signals)) {
      if (id in SIGNALS && isRecord(value)) {
        signals[id as SignalId] = {
          path: typeof value.path === "string" ? value.path : undefined,
          unit: typeof value.unit === "string" ? value.unit : undefined,
          constant: typeof value.constant === "number" ? value.constant : undefined,
        };
      }
    }
  }
  const { staleTimeout, pressureMode } = state;
  // Layouts from version 0.1.0 have one pressureMode, "IN", "MB" or "STD", instead of these two.
  const defaultUnits: DisplayUnits =
    pressureMode === "MB" ? { ...DEFAULT_UNITS, pressure: "hpa" } : DEFAULT_UNITS;
  const stdPressure = state.stdPressure ?? pressureMode === "STD";
  return {
    signals,
    demo: state.demo === true,
    staleTimeout:
      typeof staleTimeout === "number" && staleTimeout >= 0
        ? staleTimeout
        : DEFAULT_CONFIG.staleTimeout,
    units: isRecord(state.units) ? parseDisplayUnits(state.units, defaultUnits) : defaultUnits,
    stdPressure: stdPressure === true,
  };
}
