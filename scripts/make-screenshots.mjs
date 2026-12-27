// Renders every panel of the built bundle to docs/panels/*.png with example values.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "docs/panels");

const VALUES = {
  roll: 15,
  pitch: 6,
  heading: 75,
  altitude: 3450,
  airspeed: 95,
  climbRate: 700,
  turnRate: 3,
  slipSkid: 3,
  pressure: 29.92,
  mach: 0.145,
  aoa: 4,
  sideslip: -3,
  selAltitude: 3600,
  selAirspeed: 110,
  selHeading: 90,
  fdRoll: 20,
  fdPitch: 8,
  locDeviation: 0.5,
  gsDeviation: -0.4,
  vfe: 85,
  vne: 160,
  flightMode: 2,
  speedMode: 1,
  lnavMode: 3,
  vnavMode: 4,
  course: 60,
  bearing: 140,
  courseDeviation: 0.6,
  cdi: 1,
  distance: 12.3,
};

const PANELS = [
  ["eadi", "EADI (Primary Flight Display)", 600, 600],
  ["ehsi", "EHSI (Horizontal Situation)", 600, 600],
  ["basic-six", "Basic Six", 900, 600],
  ["attitude-indicator", "Attitude Indicator", 480, 480],
  ["altimeter", "Altimeter", 480, 480],
  ["airspeed-indicator", "Airspeed Indicator", 480, 480],
  ["heading-indicator", "Heading Indicator", 480, 480],
  ["turn-coordinator", "Turn Coordinator", 480, 480],
  ["vertical-speed-indicator", "Vertical Speed Indicator", 480, 480],
];

fs.mkdirSync(outDir, { recursive: true });
const bundle = fs.readFileSync(path.join(root, "dist/extension.js"), "utf8");
const browser = await chromium.launch();
for (const [file, name, width, height] of PANELS) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(
    `<body style="margin:0"><div id="panel" style="width:${width}px;height:${height}px"></div></body>`,
  );
  await page.addScriptTag({
    content: `{ const module = { exports: {} }; (function (module, exports) {${bundle}\n})(module, module.exports); window.extension = module.exports; }`,
  });
  await page.evaluate(
    async ([panelName, values]) => {
      const signals = Object.fromEntries(
        Object.entries(values).map(([id, constant]) => [id, { constant }]),
      );
      window.extension.activate({
        registerPanel: (panel) => {
          if (panel.name === panelName) {
            panel.initPanel({
              panelElement: document.getElementById("panel"),
              initialState: { signals },
              watch() {},
              saveState() {},
              subscribe() {},
              updatePanelSettingsEditor() {},
            });
          }
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 500));
    },
    [name, VALUES],
  );
  if ((await page.locator("svg[role=img]").count()) === 0) {
    throw new Error(`Panel not rendered: ${name}`);
  }
  await page.screenshot({ path: path.join(outDir, `${file}.png`), omitBackground: true });
  await page.close();
}
await browser.close();
console.log(`${PANELS.length} screenshots in ${outDir}`);
