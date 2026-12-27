import {
  SettingsTreeAction,
  SettingsTreeFields,
  SettingsTreeNode,
  SettingsTreeNodes,
} from "@foxglove/extension";

import { PanelConfig, SignalConfig, parseConfig } from "../signals/config";
import {
  DISPLAY_UNITS,
  DisplayQuantity,
  UNIT_SYSTEMS,
  displayUnit,
  findUnitSystem,
  isDisplayQuantity,
} from "../signals/displayUnits";
import { parseMessagePath } from "../signals/messagePath";
import { PRESETS } from "../signals/presets";
import { SignalId, getSignal } from "../signals/signals";
import { UNITS, findUnit } from "../signals/units";

/** The signals whose settings hold the display unit. Related ones, such as Vne, follow it. */
const DISPLAY_UNIT_SIGNALS: Partial<Record<SignalId, DisplayQuantity>> = {
  altitude: "altitude",
  airspeed: "speed",
  climbRate: "climb",
  pressure: "pressure",
  distance: "distance",
};

/** Hides conversion noise such as 299.99999999999994. */
const tidy = (value: number) => Number(value.toPrecision(10));

function signalNode(id: SignalId, panelConfig: PanelConfig): SettingsTreeNode {
  const config: SignalConfig | undefined = panelConfig.signals[id];
  const { label, quantity, help } = getSignal(id);
  // Fixed values are stored in one unit but shown and edited in the display unit.
  const shown = isDisplayQuantity(quantity) ? displayUnit(quantity, panelConfig.units) : undefined;
  const unit = shown?.short ?? getSignal(id).unit;
  const path = config?.path ?? "";
  const parsed = path.trim() === "" ? undefined : parseMessagePath(path);
  const fields: SettingsTreeFields = {
    path: {
      label: "Message path",
      input: "messagepath",
      value: path,
      supportsMessagePathFunctions: false,
      help,
      error: parsed?.ok === false ? parsed.error : undefined,
    },
  };
  if (parsed) {
    if (UNITS[quantity].length > 1) {
      fields.unit = {
        label: "Source unit",
        help: "Unit of the number in the message",
        input: "select",
        value: findUnit(quantity, config?.unit).id,
        options: UNITS[quantity].map((item) => ({ label: item.label, value: item.id })),
      };
    }
  } else {
    fields.constant = {
      label: unit ? `Fixed value (${unit})` : "Fixed value",
      input: "number",
      value:
        config?.constant != undefined && shown
          ? tidy(config.constant * shown.factor)
          : config?.constant,
      placeholder: "none",
      help,
    };
  }
  const displayQuantity = DISPLAY_UNIT_SIGNALS[id];
  if (displayQuantity) {
    fields.display = {
      label: "Display unit",
      input: "select",
      value: panelConfig.units[displayQuantity],
      options: DISPLAY_UNITS[displayQuantity].map((item) => ({
        label: item.label,
        value: item.id,
      })),
      help: "Unit of the instrument's scale. The source unit only describes the message.",
    };
  }
  const active = parsed != undefined || config?.constant != undefined;
  return { label, fields, defaultExpansionState: active ? "expanded" : "collapsed" };
}

export function buildSettings(
  config: PanelConfig,
  signalIds: readonly SignalId[],
): SettingsTreeNodes {
  const general: SettingsTreeFields = {
    preset: {
      label: "Apply preset",
      input: "select",
      value: "",
      options: [
        { label: "Choose…", value: "" },
        ...PRESETS.map((preset) => ({ label: preset.label, value: preset.id })),
      ],
      help: "Fills in message paths and units for a common setup. Edit them below afterwards.",
    },
    demo: {
      label: "Demo data",
      input: "boolean",
      value: config.demo,
      help: "Animate with synthetic data and ignore messages",
    },
    staleTimeout: {
      label: "Stale after (s)",
      input: "number",
      min: 0,
      step: 0.5,
      value: config.staleTimeout,
      help: "Flag a signal when no message arrived for this long. 0 disables the check.",
    },
  };
  if (signalIds.some((id) => DISPLAY_UNIT_SIGNALS[id])) {
    const system = findUnitSystem(config.units);
    general.unitSystem = {
      label: "Unit system",
      input: "select",
      value: system?.id ?? "",
      options: [
        ...(system ? [] : [{ label: "Custom", value: "" }]),
        ...UNIT_SYSTEMS.map((item) => ({ label: item.label, value: item.id })),
      ],
      help: "Sets the display unit of every signal. Change single ones under Signals.",
    };
  }
  if (signalIds.includes("mach")) {
    general.stdPressure = {
      label: "Standard pressure",
      input: "boolean",
      value: config.stdPressure,
      help: "Show STD instead of the altimeter setting",
    };
  }
  return {
    general: { label: "General", fields: general },
    signals: {
      label: "Signals",
      children: Object.fromEntries(signalIds.map((id) => [id, signalNode(id, config)])),
    },
  };
}

export function applyPreset(
  config: PanelConfig,
  presetId: unknown,
  signalIds: readonly SignalId[],
): PanelConfig {
  const preset = PRESETS.find((item) => item.id === presetId);
  if (!preset) {
    return config;
  }
  const signals = { ...config.signals };
  for (const id of signalIds) {
    if (preset.signals[id]) {
      signals[id] = preset.signals[id];
    }
  }
  return { ...config, demo: false, signals };
}

/** Returns the config after a settings editor action. */
export function reduceSettings(
  config: PanelConfig,
  action: SettingsTreeAction,
  signalIds: readonly SignalId[],
): PanelConfig {
  if (action.action !== "update") {
    return config;
  }
  const { path, value } = action.payload;
  const [section, key, field] = path;
  if (section === "general" && key === "preset") {
    return applyPreset(config, value, signalIds);
  }
  if (section === "general" && key === "unitSystem") {
    const system = UNIT_SYSTEMS.find((item) => item.id === value);
    return system ? { ...config, units: system.units } : config;
  }
  // Going through parseConfig drops anything with an unexpected type.
  if (section === "general" && key != undefined) {
    return parseConfig({ ...config, [key]: value });
  }
  const id = signalIds.find((item) => item === key);
  if (section === "signals" && id != undefined && field != undefined) {
    const displayQuantity = DISPLAY_UNIT_SIGNALS[id];
    if (field === "display") {
      return displayQuantity
        ? parseConfig({ ...config, units: { ...config.units, [displayQuantity]: value } })
        : config;
    }
    const { quantity } = getSignal(id);
    const stored =
      field === "constant" && typeof value === "number" && isDisplayQuantity(quantity)
        ? value / displayUnit(quantity, config.units).factor
        : value;
    const signals = { ...config.signals, [id]: { ...config.signals[id], [field]: stored } };
    return parseConfig({ ...config, signals });
  }
  return config;
}
