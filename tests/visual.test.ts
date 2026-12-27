/**
 * Runs the built bundle in Chromium behind a minimal PanelExtensionContext and compares it with
 * renderings of the original Qt widgets (see tests/reference/render_reference.cpp).
 */
import fs from "node:fs";
import path from "node:path";
import pixelmatch from "pixelmatch";
import { Browser, Page, chromium } from "playwright";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "tests/output");

const CASES: Record<string, number>[] = [
  {
    roll: 0,
    pitch: 0,
    heading: 0,
    altitude: 0,
    airspeed: 0,
    climbRate: 0,
    turnRate: 0,
    slipSkid: 0,
    pressure: 29.92,
    mach: 0,
    aoa: 0,
    sideslip: 0,
    selAltitude: 0,
    selAirspeed: 0,
    selHeading: 0,
    fdRoll: 0,
    fdPitch: 0,
    locDeviation: 0,
    gsDeviation: 0,
    stall: 0,
    course: 0,
    bearing: 0,
    courseDeviation: 0,
    distance: 0,
    cdi: 1,
  },
  {
    roll: 25,
    pitch: 10,
    heading: 75,
    altitude: 3450,
    airspeed: 95,
    climbRate: 700,
    turnRate: 3,
    slipSkid: 5,
    pressure: 30.1,
    mach: 0.145,
    aoa: 4,
    sideslip: -3,
    selAltitude: 3600,
    selAirspeed: 110,
    selHeading: 90,
    fdRoll: 20,
    fdPitch: 6,
    locDeviation: 0.5,
    gsDeviation: -0.4,
    stall: 0,
    course: 60,
    bearing: 140,
    courseDeviation: 0.6,
    distance: 12.3,
    cdi: 1,
  },
  {
    roll: -50,
    pitch: -18,
    heading: 312,
    altitude: 12780,
    airspeed: 182,
    climbRate: -1500,
    turnRate: -5,
    slipSkid: -10,
    pressure: 29.2,
    mach: 0.62,
    aoa: -6,
    sideslip: 8,
    selAltitude: 12000,
    selAirspeed: 170,
    selHeading: 290,
    fdRoll: -20,
    fdPitch: -5,
    locDeviation: -0.8,
    gsDeviation: 0.7,
    stall: 1,
    course: 250,
    bearing: 10,
    courseDeviation: -0.4,
    distance: 87.6,
    cdi: 2,
  },
].map((values) => ({
  ...values,
  vfe: 85,
  vne: 160,
  flightMode: 2,
  speedMode: 1,
  lnavMode: 3,
  vnavMode: 4,
}));

const PANELS: [ref: string, name: string, size: number][] = [
  ["ai", "Attitude Indicator", 480],
  ["alt", "Altimeter", 480],
  ["asi", "Airspeed Indicator", 480],
  ["hi", "Heading Indicator", 480],
  ["tc", "Turn Coordinator", 480],
  ["vsi", "Vertical Speed Indicator", 480],
  ["ehsi", "EHSI (Horizontal Situation)", 600],
  ["eadi", "EADI (Primary Flight Display)", 600],
];

/** Unit names below the tapes, in screenshot pixels: an addition the Qt widget does not have. */
const EADI_UNIT_NAMES = [
  { x: 60, y: 474, w: 52, h: 24 },
  { x: 476, y: 474, w: 52, h: 24 },
  { x: 548, y: 410, w: 44, h: 24 },
];

let browser: Browser;
let page: Page;

beforeAll(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.setContent(`<body style="margin:0;background:#fff"><div id="panel"></div></body>`);
  const bundle = fs.readFileSync(path.join(root, "dist/extension.js"), "utf8");
  await page.addScriptTag({
    content: `
      window.panels = {};
      { const module = { exports: {} }; const exports = module.exports;
        (function (module, exports, require) {${bundle}\n})(module, exports, (name) => { throw new Error("unexpected require " + name); });
        module.exports.activate({ mode: "test", registerPanel: (p) => { window.panels[p.name] = p.initPanel; } }); }
      window.mount = (name, size, initialState) => {
        window.cleanup?.();
        const panelElement = document.getElementById("panel");
        panelElement.style.cssText = "width:" + size.w + "px;height:" + size.h + "px";
        const context = {
          panelElement, initialState, subscriptions: [], saved: undefined, settings: undefined,
          watch() {}, saveState(s) { this.saved = s; }, subscribe(s) { this.subscriptions = s; },
          updatePanelSettingsEditor(s) { this.settings = s; },
        };
        window.context = context;
        window.cleanup = window.panels[name](context);
      };
      window.send = (state) => new Promise((resolve) => window.context.onRender(state, () =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))));
    `,
  });
});

afterAll(async () => {
  await browser.close();
});

/* eslint-disable @typescript-eslint/no-explicit-any */
async function mount(name: string, w: number, h: number, state: unknown) {
  await page.setViewportSize({ width: w, height: h });
  await page.evaluate(
    ([n, size, s]) => {
      (window as any).mount(n, size, s);
    },
    [name, { w, h }, state] as const,
  );
  await page.waitForFunction(
    () => (window as any).context.settings && (window as any).context.onRender,
  );
}
const send = async (state: unknown) => {
  await page.evaluate(async (s) => await (window as any).send(s), state);
};
const message = (value: unknown, sec = 1) => ({
  topic: "/t",
  schemaName: "x",
  message: value,
  receiveTime: { sec, nsec: 0 },
  sizeInBytes: 0,
});
const allPaths = (values: Record<string, number>) => ({
  signals: Object.fromEntries(Object.keys(values).map((id) => [id, { path: `/t.${id}` }])),
});

describe("matches the Qt widgets", () => {
  for (const [ref, name, size] of PANELS) {
    it.each([0, 1, 2])(`${ref} case %i`, async (index) => {
      const values = CASES[index]!;
      await mount(name, size, size, allPaths(values));
      await send({ currentFrame: [message(values)], currentTime: { sec: 1, nsec: 0 } });
      expect(await page.locator("[role=status]").count()).toBe(0);

      const actual = PNG.sync.read(
        await page.screenshot({ path: path.join(outDir, `${ref}_${index}.png`) }),
      );
      const expected = PNG.sync.read(
        fs.readFileSync(path.join(root, `tests/reference/ref_${ref}_${index}.png`)),
      );
      for (const box of ref === "eadi" ? EADI_UNIT_NAMES : []) {
        PNG.bitblt(expected, actual, box.x, box.y, box.w, box.h, box.x, box.y);
      }
      const diff = new PNG({ width: size, height: size });
      const count = pixelmatch(actual.data, expected.data, diff.data, size, size, {
        threshold: 0.2,
      });
      fs.writeFileSync(path.join(outDir, `${ref}_${index}_diff.png`), PNG.sync.write(diff));
      const percent = (100 * count) / (size * size);
      console.log(`${ref}_${index}: ${percent.toFixed(2)}% differing pixels`);
      expect(percent).toBeLessThan(1.5);
    });
  }
});

describe("panel behaviour", () => {
  const banner = async () => await page.locator("[role=status]").allTextContents();

  it("registers every panel", async () => {
    expect(await page.evaluate(() => Object.keys((window as any).panels).length)).toBe(9);
  });

  it("guides an unconfigured panel, then applies a preset from the settings", async () => {
    await mount("Attitude Indicator", 300, 300, undefined);
    expect((await banner())[0]).toContain("No signals configured");
    await page.evaluate(() => {
      (window as any).context.settings.actionHandler({
        action: "update",
        payload: { path: ["general", "preset"], input: "select", value: "px4" },
      });
    });
    await expect.poll(banner).toEqual(["NO DATA: Roll, Pitch"]);
    const state = await page.evaluate(() => ({
      saved: (window as any).context.saved.signals,
      topics: (window as any).context.subscriptions,
    }));
    expect(state.saved.roll).toEqual({ path: "/fmu/out/vehicle_attitude.q", unit: "quat_ned" });
    expect(state.topics).toEqual([{ topic: "/fmu/out/vehicle_attitude" }]);
  });

  it("flags stale data and recovers, and clears values on seek", async () => {
    await mount("Heading Indicator", 300, 300, { signals: { heading: { path: "/t.h" } } });
    await send({ currentFrame: [message({ h: 90 }, 1)], currentTime: { sec: 1, nsec: 0 } });
    expect(await banner()).toEqual([]);
    await send({ currentTime: { sec: 10, nsec: 0 } });
    expect(await banner()).toEqual(["STALE: Heading"]);
    await send({ currentFrame: [message({ h: 91 }, 10)], currentTime: { sec: 10, nsec: 0 } });
    expect(await banner()).toEqual([]);
    await send({ didSeek: true, currentTime: { sec: 2, nsec: 0 } });
    expect(await banner()).toEqual(["NO DATA: Heading"]);
  });

  it("draws nothing outside the canvas of a non-square panel", async () => {
    await mount("EADI (Primary Flight Display)", 300, 500, allPaths({ pitch: 0 }));
    await send({ currentFrame: [message({ pitch: 0 })], currentTime: { sec: 1, nsec: 0 } });
    const { data } = PNG.sync.read(await page.screenshot());
    const rowIsBlack = (y: number) =>
      data.subarray(y * 1200, (y + 1) * 1200).every((v, i) => i % 4 === 3 || v === 0);
    for (let y = 0; y < 99; y++) {
      expect(rowIsBlack(y) && rowIsBlack(499 - y)).toBe(true);
    }
  });

  it("redraws the scale when the display unit is changed in the settings", async () => {
    await mount("Vertical Speed Indicator", 480, 480, {
      signals: { climbRate: { path: "/t.v", unit: "mps" } },
    });
    await send({ currentFrame: [message({ v: 5 })], currentTime: { sec: 1, nsec: 0 } });
    const labels = async () => await page.locator("svg text").allTextContents();
    expect(await labels()).toEqual([]);
    await page.evaluate(() => {
      (window as any).context.settings.actionHandler({
        action: "update",
        payload: { path: ["signals", "climbRate", "display"], input: "select", value: "mps" },
      });
    });
    await expect.poll(labels).toContain("PER SECOND");
    expect(await banner()).toEqual([]);
    await page.screenshot({ path: path.join(outDir, "vsi_mps.png") });
  });

  it("animates demo data and lays out the basic six", async () => {
    await mount("Basic Six", 900, 600, { demo: true });
    expect(await page.locator("svg[role=img]").count()).toBe(6);
    const html = async () => await page.locator("#panel").innerHTML();
    const before = await html();
    await expect.poll(async () => (await html()) !== before).toBe(true);
    await page.screenshot({ path: path.join(outDir, "basic_six_demo.png") });
  });
});
