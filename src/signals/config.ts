import { SIGNALS, SignalId } from "./signals";

export type SignalConfig = {
  /** Message path to read. Takes precedence over `constant`. */
  path?: string;
  /** Id of the unit the message value is in; see UNITS. */
  unit?: string;
  /** Fixed value, in the instrument's own unit. */
  constant?: number;
};

export type SignalConfigs = Partial<Record<SignalId, SignalConfig>>;

export type PressureMode = "STD" | "IN" | "MB";

export type PanelConfig = {
  signals: SignalConfigs;
  /** Animate the instrument with synthetic data instead of messages. */
  demo: boolean;
  /** Seconds without a message before a signal is flagged; 0 disables the check. */
  staleTimeout: number;
  pressureMode: PressureMode;
};

export const DEFAULT_CONFIG: PanelConfig = {
  signals: {},
  demo: false,
  staleTimeout: 2,
  pressureMode: "IN",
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
  return {
    signals,
    demo: state.demo === true,
    staleTimeout:
      typeof staleTimeout === "number" && staleTimeout >= 0
        ? staleTimeout
        : DEFAULT_CONFIG.staleTimeout,
    pressureMode:
      pressureMode === "STD" || pressureMode === "MB" || pressureMode === "IN"
        ? pressureMode
        : DEFAULT_CONFIG.pressureMode,
  };
}
