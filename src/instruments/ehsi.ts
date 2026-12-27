// Ported from qfi_EHSI in QFlightinstruments.
import { clamp, cosDeg, formatHeading, sinDeg } from "./math";
import { LIME, MAGENTA, MEDIUM, WHITE, text } from "./text";
import { Instrument, Layer } from "./types";
import { displayUnit, toDisplay } from "../signals/displayUnits";

const CENTER = { cx: 150, cy: 150 };
const CDI_TO = 1;
const CDI_FROM = 2;

export const ehsi: Instrument = {
  title: "EHSI",
  size: 300,
  signals: ["heading", "selHeading", "course", "courseDeviation", "cdi", "bearing", "distance"],
  layers: (values, { units }) => {
    const heading = values.heading ?? 0;
    const { course, selHeading, bearing, distance, courseDeviation } = values;
    const courseAngle = (course ?? 0) - heading;
    // Without a TO/FROM source the bar is still shown whenever there is a deviation.
    const deviationVisible =
      courseDeviation != undefined && (values.cdi == undefined || values.cdi !== 0);

    const layers: Layer[] = [{ type: "image", asset: "ehsi_back" }];
    if (deviationVisible) {
      layers.push({ type: "image", asset: "ehsi_dev_scale", rotate: courseAngle, ...CENTER });
    }
    const delta = 52.5 * clamp(courseDeviation ?? 0, -1, 1);
    const deviated = {
      x: delta * cosDeg(courseAngle),
      y: delta * sinDeg(courseAngle),
      rotate: courseAngle,
      ...CENTER,
    };
    if (deviationVisible) {
      layers.push({ type: "image", asset: "ehsi_dev_bar", ...deviated });
    }
    if (bearing != undefined) {
      layers.push({ type: "image", asset: "ehsi_brg_arrow", rotate: bearing - heading, ...CENTER });
    }
    if (course != undefined) {
      layers.push({ type: "image", asset: "ehsi_crs_arrow", rotate: courseAngle, ...CENTER });
    }
    if (deviationVisible && values.cdi === CDI_TO) {
      layers.push({ type: "image", asset: "ehsi_cdi_to", ...deviated });
    } else if (deviationVisible && values.cdi === CDI_FROM) {
      layers.push({ type: "image", asset: "ehsi_cdi_from", ...deviated });
    }
    layers.push(
      { type: "image", asset: "ehsi_mask" },
      { type: "image", asset: "ehsi_hdg_scale", rotate: -heading, ...CENTER },
    );
    if (selHeading != undefined) {
      layers.push(
        { type: "image", asset: "ehsi_hdg_bug", rotate: selHeading - heading, ...CENTER },
        text(`HDG ${formatHeading(selHeading)}`, 50, 25, MEDIUM, MAGENTA),
      );
    }
    if (course != undefined) {
      layers.push(text(`CRS ${formatHeading(course)}`, 250, 25, MEDIUM, LIME));
    }
    if (distance != undefined) {
      const shown = Math.abs(toDisplay("distance", units, distance));
      const label = `${shown.toFixed(1).padStart(4)} ${displayUnit("distance", units).short}`;
      layers.push(text(label, 250, 275, MEDIUM, WHITE));
    }
    layers.push({ type: "image", asset: "ehsi_mark" });
    return layers;
  },
};
