import {
  airspeedIndicator,
  altimeter,
  attitudeIndicator,
  headingIndicator,
  turnCoordinator,
  verticalSpeedIndicator,
} from "../instruments/basicSix";
import { eadi } from "../instruments/eadi";
import { ehsi } from "../instruments/ehsi";
import { Instrument } from "../instruments/types";

export type PanelDef = {
  /** Shown in the "Add panel" list. Saved layouts refer to it, so do not rename. */
  name: string;
  /** Arranged as a grid when there is more than one. */
  instruments: readonly Instrument[];
  background?: string;
};

export const PANELS: readonly PanelDef[] = [
  { name: "EADI (Primary Flight Display)", instruments: [eadi], background: "#000" },
  { name: "EHSI (Horizontal Situation)", instruments: [ehsi], background: "#000" },
  {
    name: "Basic Six",
    instruments: [
      airspeedIndicator,
      attitudeIndicator,
      altimeter,
      turnCoordinator,
      headingIndicator,
      verticalSpeedIndicator,
    ],
  },
  { name: "Attitude Indicator", instruments: [attitudeIndicator] },
  { name: "Altimeter", instruments: [altimeter] },
  { name: "Airspeed Indicator", instruments: [airspeedIndicator] },
  { name: "Heading Indicator", instruments: [headingIndicator] },
  { name: "Turn Coordinator", instruments: [turnCoordinator] },
  { name: "Vertical Speed Indicator", instruments: [verticalSpeedIndicator] },
];
