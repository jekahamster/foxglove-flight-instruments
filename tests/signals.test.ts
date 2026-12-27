import { MessageEvent } from "@foxglove/extension";
import { describe, expect, it } from "vitest";

import { SignalStore } from "../src/signals/SignalStore";
import { DEFAULT_CONFIG, parseConfig } from "../src/signals/config";
import { getAtPath, parseMessagePath } from "../src/signals/messagePath";
import { Quantity, findUnit } from "../src/signals/units";

function read(path: string, message: unknown): unknown {
  const parsed = parseMessagePath(path);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }
  return getAtPath(message, parsed.path.parts);
}

const convert = (quantity: Quantity, unit: string, raw: unknown) =>
  findUnit(quantity, unit).convert(raw);

/** ZYX Euler angles in degrees to [w, x, y, z]. */
function quat(roll: number, pitch: number, yaw: number): [number, number, number, number] {
  const [r, p, y] = [roll, pitch, yaw].map((a) => (a * Math.PI) / 360) as [number, number, number];
  const [cr, sr, cp, sp, cy, sy] = [
    Math.cos(r),
    Math.sin(r),
    Math.cos(p),
    Math.sin(p),
    Math.cos(y),
    Math.sin(y),
  ];
  return [
    cr * cp * cy + sr * sp * sy,
    sr * cp * cy - cr * sp * sy,
    cr * sp * cy + sr * cp * sy,
    cr * cp * sy - sr * sp * cy,
  ];
}

describe("message paths", () => {
  it("reads fields, indices, typed arrays and quoted topics", () => {
    expect(read("/a/b.c.d", { c: { d: 4 } })).toBe(4);
    expect(read("/a.q[1]", { q: new Float32Array([1, 2]) })).toBe(2);
    expect(read("/a.q[-1].x", { q: [{ x: 1 }, { x: 7 }] })).toBe(7);
    expect(read("/a", 5)).toBe(5);
    expect(parseMessagePath('"/odd.topic".x')).toEqual({
      ok: true,
      path: { topic: "/odd.topic", parts: ["x"] },
    });
  });
  it("yields undefined for missing fields", () => {
    expect(read("/a.b.c", {})).toBeUndefined();
    expect(read("/a.b[9]", { b: [1] })).toBeUndefined();
  });
  it.each([".x", "/a.b[:]", "/a.b{c==1}", "/a.b.@abs", "/a..b", '"/a.b'])("rejects %s", (path) => {
    expect(parseMessagePath(path).ok).toBe(false);
  });
});

describe("units", () => {
  it("converts NED/FRD quaternions (PX4)", () => {
    const q = new Float32Array(quat(20, 10, -90));
    expect(convert("roll", "quat_ned", q)).toBeCloseTo(20, 3);
    expect(convert("pitch", "quat_ned", q)).toBeCloseTo(10, 3);
    expect(convert("heading", "quat_ned", q)).toBeCloseTo(-90, 3);
  });
  it("converts ENU/FLU quaternions (ROS) to aviation signs", () => {
    // Right wing down 20, nose up 10, facing east: ROS pitch is negative and yaw is 0.
    const [w, x, y, z] = quat(20, -10, 0);
    const q = { x, y, z, w };
    expect(convert("roll", "quat_enu", q)).toBeCloseTo(20, 3);
    expect(convert("pitch", "quat_enu", q)).toBeCloseTo(10, 3);
    expect(convert("heading", "quat_enu", q)).toBeCloseTo(90, 3);
  });
  it("rejects degenerate quaternions", () => {
    expect(convert("roll", "quat_ned", [0, 0, 0, 0])).toBeUndefined();
    expect(convert("roll", "quat_ned", [NaN, 0, 0, 1])).toBeUndefined();
    expect(convert("roll", "quat_ned", { x: 0 })).toBeUndefined();
  });
  it("converts scalars", () => {
    expect(convert("altitude", "m", 100)).toBeCloseTo(328.084, 3);
    expect(convert("altitude", "m_down", -100)).toBeCloseTo(328.084, 3);
    expect(convert("altitude", "mm", 100000n)).toBeCloseTo(328.084, 3);
    expect(convert("speed", "mps", 10)).toBeCloseTo(19.4384, 3);
    expect(convert("speed", "mps", { x: 6, y: 8, z: 0 })).toBeCloseTo(19.4384, 3);
    expect(convert("climb", "mps_down", -1)).toBeCloseTo(196.85, 2);
    expect(convert("rate", "rps_left", -Math.PI / 60)).toBeCloseTo(3, 6);
    expect(convert("pressure", "pa", 101325)).toBeCloseTo(29.921, 3);
    expect(convert("heading", "rad_enu", Math.PI / 2)).toBeCloseTo(0, 6);
  });
  it("moves the slip ball towards the low wing when banked at rest", () => {
    // At rest and banked right the accelerometer measures g along the raised left wing.
    expect(convert("slip", "accel_flu", 1.7)).toBeGreaterThan(0);
    expect(convert("slip", "accel_frd", -1.7)).toBeGreaterThan(0);
  });
  it("rejects non-numeric and non-finite values", () => {
    expect(convert("altitude", "m", NaN)).toBeUndefined();
    expect(convert("altitude", "m", "12")).toBeUndefined();
    expect(convert("speed", "mps", {})).toBeUndefined();
  });
});

describe("SignalStore", () => {
  const event = (topic: string, sec: number, message: unknown): MessageEvent => ({
    topic,
    schemaName: "",
    message,
    receiveTime: { sec, nsec: 0 },
    sizeInBytes: 0,
  });

  it("tracks values, constants, missing, invalid and stale signals", () => {
    const store = new SignalStore();
    store.configure(["roll", "pitch", "altitude", "vne", "airspeed", "heading"], {
      roll: { path: "/att.roll", unit: "rad" },
      pitch: { path: "/att.pitch" },
      altitude: { path: "/alt.z", unit: "m" },
      airspeed: { path: "/x[:]" },
      vne: { constant: 160 },
    });
    expect(store.topics()).toEqual(["/att", "/alt"]);
    store.ingest([event("/att", 1, { roll: 0 }), event("/att", 2, { roll: Math.PI, pitch: NaN })]);
    const fresh = store.snapshot({ sec: 3, nsec: 0 }, 2);
    expect(fresh.values).toEqual({ roll: 180, vne: 160 });
    expect(fresh.problems).toEqual([
      { id: "airspeed", kind: "invalid" },
      { id: "pitch", kind: "invalid" },
      { id: "altitude", kind: "no data" },
    ]);
    const late = store.snapshot({ sec: 5, nsec: 0 }, 2);
    expect(late.problems).toContainEqual({ id: "roll", kind: "stale" });
    expect(store.snapshot({ sec: 99, nsec: 0 }, 0).problems).not.toContainEqual({
      id: "roll",
      kind: "stale",
    });
  });

  it("keeps samples when only the unit changes, drops them when the path changes", () => {
    const store = new SignalStore();
    store.configure(["altitude"], { altitude: { path: "/a.z", unit: "ft" } });
    store.ingest([event("/a", 1, { z: 10 })]);
    store.configure(["altitude"], { altitude: { path: "/a.z", unit: "m_down" } });
    expect(store.snapshot(undefined, 2).values.altitude).toBeCloseTo(-32.808, 3);
    store.configure(["altitude"], { altitude: { path: "/a.y" } });
    expect(store.snapshot(undefined, 2).values).toEqual({});
  });
});

describe("parseConfig", () => {
  it("survives malformed state", () => {
    expect(parseConfig(undefined).signals).toEqual({});
    expect(
      parseConfig({
        demo: "yes",
        staleTimeout: -1,
        signals: { roll: 3, bogus: {}, pitch: { path: 4 } },
      }),
    ).toEqual({
      demo: false,
      staleTimeout: 2,
      units: DEFAULT_CONFIG.units,
      stdPressure: false,
      signals: { pitch: { path: undefined, unit: undefined, constant: undefined } },
    });
  });
  it("keeps valid display units and converts the pressure mode of version 0.1.0", () => {
    const { units } = DEFAULT_CONFIG;
    expect(parseConfig({ units: { altitude: "m", speed: "warp" } }).units).toEqual({
      ...units,
      altitude: "m",
    });
    expect(parseConfig({ pressureMode: "MB" })).toMatchObject({
      units: { ...units, pressure: "hpa" },
      stdPressure: false,
    });
    expect(parseConfig({ pressureMode: "STD" })).toMatchObject({ units, stdPressure: true });
  });
});
