import { SettingsTreeAction } from "@foxglove/extension";
import { describe, expect, it } from "vitest";

import { airspeedAngle } from "../src/instruments/basicSix";
import { climbBarLength, eadi, formatMach } from "../src/instruments/eadi";
import { formatHeading } from "../src/instruments/math";
import { bestColumns } from "../src/panel/FlightPanel";
import { PANELS } from "../src/panel/panels";
import { reduceSettings } from "../src/panel/settings";
import { DEFAULT_CONFIG } from "../src/signals/config";
import { parseMessagePath } from "../src/signals/messagePath";
import { SignalStore } from "../src/signals/SignalStore";
import { PRESETS } from "../src/signals/presets";
import { SignalId, getSignal } from "../src/signals/signals";
import { UNITS } from "../src/signals/units";

describe("instrument scales", () => {
  it("has a continuous airspeed dial", () => {
    for (const knots of [40, 70, 130, 160]) {
      expect(airspeedAngle(knots - 1e-9)).toBeCloseTo(airspeedAngle(knots), 6);
    }
    expect(airspeedAngle(-5)).toBe(0);
    expect(airspeedAngle(999)).toBe(354);
  });
  it("compresses the climb bar", () => {
    expect([500, -1000, 2000, 9999].map(climbBarLength)).toEqual([15, 30, 50, 74]);
  });
  it("formats readouts", () => {
    expect([359.6, -90, 0.4, 720].map(formatHeading)).toEqual(["000", "270", "000", "000"]);
    expect([0, 0.145, 0.9999, 1.5, 12].map(formatMach)).toEqual([
      ".000",
      ".145",
      "1.00",
      "1.50",
      "12.0",
    ]);
  });
  it("keeps both tape images covering the window at any altitude and speed", () => {
    for (let value = 0; value < 99999; value += 37) {
      const layers = eadi.layers({ altitude: value, airspeed: value }, { pressureMode: "IN" });
      for (const asset of ["eadi_alt_scale", "eadi_asi_scale"]) {
        const tops = layers
          .flatMap((layer) => (layer.type === "image" && layer.asset === asset ? [layer.y!] : []))
          .sort((a, b) => a - b);
        expect(tops).toHaveLength(2);
        // Either contiguous across the 50..200 window or one image spans it alone.
        const covers = (from: number, to: number) => from <= 50 && to >= 200;
        const [a, b] = tops as [number, number];
        const joined = Math.abs(b - a - 300) < 1e-6 && covers(a, b + 300);
        const belowZero = value * (asset === "eadi_alt_scale" ? 0.15 : 1.5) < 80;
        expect(joined || covers(a, a + 300) || covers(b, b + 300) || belowZero).toBe(true);
      }
    }
  });
});

describe("panels", () => {
  it("have unique names", () => {
    expect(new Set(PANELS.map((panel) => panel.name)).size).toBe(PANELS.length);
  });
  it("lay out the basic six to fill the space", () => {
    expect(bestColumns(6, 900, 600)).toBe(3);
    expect(bestColumns(6, 400, 600)).toBe(2);
    expect(bestColumns(6, 1200, 150)).toBe(6);
    expect(bestColumns(6, 100, 900)).toBe(1);
  });
});

describe("presets", () => {
  it.each(PRESETS)("$id uses valid paths and units", ({ signals }) => {
    for (const [id, config] of Object.entries(signals)) {
      expect(parseMessagePath(config.path ?? "").ok).toBe(true);
      const { quantity } = getSignal(id as SignalId);
      expect(UNITS[quantity].map((unit) => unit.id)).toContain(config.unit);
    }
  });
  it("reads altitude and climb rate from ros_gz_interfaces/msg/Altimeter", () => {
    const store = new SignalStore();
    const gazebo = PRESETS.find((preset) => preset.id === "gazebo")!;
    store.configure(["altitude", "climbRate"], gazebo.signals);
    store.ingest([
      {
        topic: "/altimeter",
        schemaName: "ros_gz_interfaces/msg/Altimeter",
        message: { vertical_position: 100, vertical_velocity: -2, vertical_reference: 5 },
        receiveTime: { sec: 1, nsec: 0 },
        sizeInBytes: 0,
      },
    ]);
    const { values, problems } = store.snapshot({ sec: 1, nsec: 0 }, 2);
    expect(problems).toEqual([]);
    expect(values.altitude).toBeCloseTo(328.084, 3);
    expect(values.climbRate).toBeCloseTo(-393.701, 3);
  });
});

describe("settings", () => {
  const update = (path: string[], value: unknown) =>
    ({ action: "update", payload: { path, value, input: "string" } }) as SettingsTreeAction;

  it("edits a signal and applies presets only to the panel's own signals", () => {
    const edited = reduceSettings(DEFAULT_CONFIG, update(["signals", "roll", "path"], "/a.b"), [
      "roll",
    ]);
    expect(edited.signals.roll?.path).toBe("/a.b");
    const preset = reduceSettings(edited, update(["general", "preset"], "px4"), ["roll"]);
    expect(Object.keys(preset.signals)).toEqual(["roll"]);
    expect(preset.signals.roll?.unit).toBe("quat_ned");
  });
  it("ignores unknown signals and clears constants", () => {
    expect(reduceSettings(DEFAULT_CONFIG, update(["signals", "roll", "path"], "/a"), [])).toBe(
      DEFAULT_CONFIG,
    );
    const fixed = reduceSettings(DEFAULT_CONFIG, update(["signals", "vne", "constant"], 150), [
      "vne",
    ]);
    expect(fixed.signals.vne?.constant).toBe(150);
    const cleared = reduceSettings(fixed, update(["signals", "vne", "constant"], undefined), [
      "vne",
    ]);
    expect(cleared.signals.vne?.constant).toBeUndefined();
  });
});
