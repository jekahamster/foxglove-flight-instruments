import { Dial } from "./dial";
import { AssetName } from "../generated/assets";
import { DisplayUnits } from "../signals/displayUnits";
import { SignalId, Values } from "../signals/signals";

/** One drawn layer, in the instrument's design coordinates. Layers are painted in array order. */
export type Layer =
  | {
      type: "image";
      asset: AssetName;
      x?: number;
      y?: number;
      /** Clockwise degrees about (cx, cy), a point in the image's own coordinates. */
      rotate?: number;
      cx?: number;
      cy?: number;
    }
  | { type: "dial"; dial: Dial; x?: number; y?: number; rotate?: number; cx?: number; cy?: number }
  | { type: "rect"; x: number; y: number; width: number; height: number }
  | { type: "text"; x: number; y: number; text: string; size: number; color: string };

export type DisplayOptions = { units: DisplayUnits; stdPressure: boolean };

export type Instrument = {
  title: string;
  /** Side of the square design canvas. */
  size: number;
  signals: readonly SignalId[];
  /** Missing values are drawn at rest or hidden; the panel flags them separately. */
  layers: (values: Values, options: DisplayOptions) => Layer[];
};
