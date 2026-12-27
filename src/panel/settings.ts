import {
  SettingsTreeAction,
  SettingsTreeFields,
  SettingsTreeNode,
  SettingsTreeNodes,
} from "@foxglove/extension";

import { PanelConfig, SignalConfig, parseConfig } from "../signals/config";
import { parseMessagePath } from "../signals/messagePath";
import { PRESETS } from "../signals/presets";
import { SignalId, getSignal } from "../signals/signals";
import { UNITS, findUnit } from "../signals/units";

function signalNode(id: SignalId, config: SignalConfig | undefined): SettingsTreeNode {
  const { label, quantity, unit, help } = getSignal(id);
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
        input: "select",
        value: findUnit(quantity, config?.unit).id,
        options: UNITS[quantity].map((item) => ({ label: item.label, value: item.id })),
      };
    }
  } else {
    fields.constant = {
      label: unit ? `Fixed value (${unit})` : "Fixed value",
      input: "number",
      value: config?.constant,
      placeholder: "none",
      help,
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
  if (signalIds.includes("mach")) {
    general.pressureMode = {
      label: "Pressure display",
      input: "select",
      value: config.pressureMode,
      options: [
        { label: "inHg", value: "IN" },
        { label: "Millibar", value: "MB" },
        { label: "STD", value: "STD" },
      ],
    };
  }
  return {
    general: { label: "General", fields: general },
    signals: {
      label: "Signals",
      children: Object.fromEntries(signalIds.map((id) => [id, signalNode(id, config.signals[id])])),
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
  // Going through parseConfig drops anything with an unexpected type.
  if (section === "general" && key != undefined) {
    return parseConfig({ ...config, [key]: value });
  }
  const id = signalIds.find((item) => item === key);
  if (section === "signals" && id != undefined && field != undefined) {
    const signals = { ...config.signals, [id]: { ...config.signals[id], [field]: value } };
    return parseConfig({ ...config, signals });
  }
  return config;
}
