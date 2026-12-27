import { SettingsTreeAction } from "@foxglove/extension";
import { describe, expect, it } from "vitest";

import { climbBarLength, eadi, formatMach } from "../src/instruments/eadi";
import { Dial } from "../src/instruments/dial";
import {
  AIRSPEED_KMH,
  AIRSPEED_MPH,
  AIRSPEED_MPS,
  ALTITUDE_M,
  CLIMB_MPS,
  EADI_CLIMB_MPS,
  PRESSURE_HPA,
  airspeedAngle,
  climbBarLengthMps,
} from "../src/instruments/faces";
import { formatHeading } from "../src/instruments/math";
import { Layer } from "../src/instruments/types";
import { bestColumns } from "../src/panel/FlightPanel";
import { PANELS } from "../src/panel/panels";
import { applyPreset, buildSettings, reduceSettings } from "../src/panel/settings";
import { DEFAULT_CONFIG, PanelConfig } from "../src/signals/config";
import { DisplayUnits, UNIT_SYSTEMS } from "../src/signals/displayUnits";
import { parseMessagePath } from "../src/signals/messagePath";
import { SignalStore } from "../src/signals/SignalStore";
import { PRESETS } from "../src/signals/presets";
import { SignalId, Values, getSignal } from "../src/signals/signals";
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
      const layers = eadi.layers({ altitude: value, airspeed: value }, DEFAULT_CONFIG);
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

describe("display units", () => {
  const METRIC = UNIT_SYSTEMS.find((system) => system.id === "metric")!.units;
  const instrument = (title: string) =>
    PANELS.flatMap((panel) => panel.instruments).find((item) => item.title === title)!;
  const draw = (title: string, values: Values, units: Partial<DisplayUnits>) =>
    instrument(title).layers(values, { units: { ...METRIC, ...units }, stdPressure: false });

  /** Clockwise angle from the top at which a number is printed on a dial. */
  const printedAt = (dial: Dial, text: string, side: "any" | "upper" | "lower" = "any") => {
    const angles = dial.flatMap((shape) =>
      shape.type === "text" &&
      shape.text === text &&
      (side === "any" || (side === "upper" ? shape.y < 120 : shape.y > 120))
        ? [(Math.atan2(shape.x - 120, 120 - shape.y) * 180) / Math.PI]
        : [],
    );
    expect(angles).toHaveLength(1);
    return angles[0]!;
  };
  const hand = (layers: Layer[], asset: string) => {
    const layer = layers.find((item) => item.type === "image" && item.asset === asset);
    return layer?.type === "image" ? layer.rotate! : NaN;
  };
  const dialOf = (layers: Layer[], expected: Dial) =>
    layers.some((layer) => layer.type === "dial" && layer.dial === expected);
  const expectSameAngle = (a: number, b: number) => {
    expect(Math.cos(((a - b) * Math.PI) / 180)).toBeCloseTo(1, 6);
  };

  it.each([
    ["kmh", AIRSPEED_KMH, 1.852, [100, 150, 200, 250, 300, 350]],
    ["mph", AIRSPEED_MPH, 1.15077945, [60, 80, 100, 120, 140, 160, 180, 200, 220]],
    ["mps", AIRSPEED_MPS, 0.51444444, [0, 10, 20, 30, 40, 50, 60]],
  ] as const)("points the airspeed needle at the printed number in %s", (speed, dial, k, marks) => {
    for (const value of marks) {
      const layers = draw("Airspeed Indicator", { airspeed: value / k }, { speed });
      expect(dialOf(layers, dial)).toBe(true);
      expectSameAngle(hand(layers, "asi_hand"), printedAt(dial, String(value)));
    }
  });

  it("points the vertical speed needle at the printed number in m/s", () => {
    const fpm = 60 / 0.3048;
    // The artwork's needle points at 9 o'clock when it is not rotated.
    const needle = (mps: number) =>
      hand(draw("Vertical Speed Indicator", { climbRate: mps * fpm }, {}), "vsi_hand") - 90;
    expectSameAngle(needle(0), printedAt(CLIMB_MPS, "0"));
    for (const mps of [2, 4, 6, 8]) {
      expectSameAngle(needle(mps), printedAt(CLIMB_MPS, String(mps), "upper"));
      expectSameAngle(needle(-mps), printedAt(CLIMB_MPS, String(mps), "lower"));
    }
    expect(needle(5)).toBeCloseTo(-4, 6);
    expect(needle(50)).toBe(needle(10));
  });

  it("turns the altimeter hands once per 1,000 m and 10,000 m", () => {
    const layers = draw("Altimeter", { altitude: 2300 / 0.3048 }, {});
    expect(dialOf(layers, ALTITUDE_M)).toBe(true);
    expectSameAngle(hand(layers, "alt_hand_2"), printedAt(ALTITUDE_M, "3"));
    expectSameAngle(hand(layers, "alt_hand_1"), 2.3 * 36);
  });

  it("brings the altimeter setting in hPa into the window at 3 o'clock", () => {
    for (const hPa of [940, 1000, 1050]) {
      const layers = draw("Altimeter", { pressure: hPa / 33.8638866667 }, { altitude: "ft" });
      const drum = layers.find((layer) => layer.type === "dial" && layer.dial === PRESSURE_HPA);
      const rotate = drum?.type === "dial" ? drum.rotate! : NaN;
      expectSameAngle(printedAt(PRESSURE_HPA, String(hPa)) + rotate, 90);
    }
  });

  it("labels the EADI climb scale where the bar ends", () => {
    expect([2.5, -5, 10, 30, 99].map(climbBarLengthMps)).toEqual([15, 30, 50, 70, 74]);
    for (const mps of [5, 10, 30]) {
      const ys = EADI_CLIMB_MPS.flatMap((shape) =>
        shape.type === "text" && shape.text === String(mps) ? [shape.y] : [],
      );
      expect(ys).toEqual([75 - climbBarLengthMps(mps), 75 + climbBarLengthMps(mps)]);
    }
  });

  it("converts the EADI and EHSI readouts and names their units", () => {
    const texts = (layers: Layer[]) =>
      layers.flatMap((layer) => (layer.type === "text" ? [layer.text.trim()] : []));
    const values = { altitude: 1000, airspeed: 100, pressure: 29.92, selAltitude: 2000 };
    expect(texts(draw("EADI", values, {}))).toEqual(
      expect.arrayContaining(["305", "185", "610", "1013 HPA", "M", "KM/H", "M/S"]),
    );
    expect(texts(eadi.layers(values, DEFAULT_CONFIG))).toEqual(
      expect.arrayContaining(["1000", "100", "2000", "29.92 IN", "FT", "KT", "FPM"]),
    );
    expect(texts(draw("EHSI", { distance: 10 }, {}))).toContain("18.5 km");
    expect(texts(draw("EHSI", { distance: 10 }, { distance: "nm" }))).toContain("10.0 NM");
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
      if (Object.keys(config).length === 0) {
        continue;
      }
      expect(parseMessagePath(config.path ?? "").ok).toBe(true);
      const { quantity } = getSignal(id as SignalId);
      expect(UNITS[quantity].map((unit) => unit.id)).toContain(config.unit);
    }
  });
  it("shows a left turn of an ArduPilot model in Gazebo as a left turn", () => {
    const store = new SignalStore();
    const ids: SignalId[] = ["heading", "pitch", "turnRate", "slipSkid", "airspeed"];
    const mixed = applyPreset(applyPreset(DEFAULT_CONFIG, "gazebo", ids), "gazebo_ardupilot", ids);
    store.configure(ids, mixed.signals);
    // Nose 10 deg up and 30 deg left of the start, for an IMU with x forward, y right, z down.
    const [p, y] = [(5 * Math.PI) / 180, (-15 * Math.PI) / 180];
    const orientation = {
      w: Math.cos(p) * Math.cos(y),
      x: -Math.sin(p) * Math.sin(y),
      y: Math.sin(p) * Math.cos(y),
      z: Math.cos(p) * Math.sin(y),
    };
    const message = {
      orientation,
      angular_velocity: { x: 0, y: 0, z: -0.1 },
      linear_acceleration: { x: 0, y: -1, z: -9.8 },
    };
    const receiveTime = { sec: 1, nsec: 0 };
    store.ingest([{ topic: "/imu", schemaName: "", message, receiveTime, sizeInBytes: 0 }]);
    const { values, problems } = store.snapshot(receiveTime, 2);
    expect(problems).toEqual([]);
    expect(values.heading).toBeCloseTo(-30, 6);
    expect(values.pitch).toBeCloseTo(10, 6);
    expect(values.turnRate).toBeCloseTo(-5.73, 2);
    expect(values.slipSkid).toBeGreaterThan(0);
    expect(values.airspeed).toBeUndefined();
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
  it("selects display units one by one or as a system", () => {
    const ids: SignalId[] = ["altitude", "climbRate"];
    const one = reduceSettings(
      DEFAULT_CONFIG,
      update(["signals", "climbRate", "display"], "mps"),
      ids,
    );
    expect(one.units).toEqual({ ...DEFAULT_CONFIG.units, climb: "mps" });
    expect(one.signals).toEqual({});
    const bad = reduceSettings(one, update(["signals", "climbRate", "display"], "parsec"), ids);
    expect(bad.units).toEqual(DEFAULT_CONFIG.units);
    const all = reduceSettings(one, update(["general", "unitSystem"], "metric"), ids);
    expect(all.units.altitude).toBe("m");
    expect(reduceSettings(all, update(["general", "unitSystem"], ""), ids)).toBe(all);
  });
  it("edits fixed values in the display unit", () => {
    const metric = { ...DEFAULT_CONFIG, units: { ...DEFAULT_CONFIG.units, speed: "kmh" as const } };
    const fixed = reduceSettings(metric, update(["signals", "vne", "constant"], 300), ["vne"]);
    expect(fixed.signals.vne?.constant).toBeCloseTo(161.987, 3);
    const field = (config: PanelConfig) =>
      buildSettings(config, ["vne"]).signals?.children?.vne?.fields?.constant;
    expect(field(fixed)).toMatchObject({ value: 300, label: "Fixed value (km/h)" });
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
