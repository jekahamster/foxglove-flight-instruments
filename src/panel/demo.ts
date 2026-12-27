import { Values } from "../signals/signals";

/** A gentle, repeating synthetic flight. `t` is in seconds. */
export function demoValues(t: number): Values {
  const wave = (period: number, phase = 0) => Math.sin((2 * Math.PI * t) / period + phase);
  const roll = 30 * wave(20);
  const pitch = 8 * wave(14, 1);
  const altitude = 3000 + 1500 * wave(60);
  const heading = (((90 + 120 * wave(80)) % 360) + 360) % 360;
  return {
    roll,
    pitch,
    heading,
    altitude,
    airspeed: 105 + 35 * wave(30),
    climbRate: 1500 * wave(60, Math.PI / 2),
    turnRate: 3 * wave(20),
    slipSkid: 5 * wave(9),
    pressure: 29.92,
    mach: 0.16 + 0.05 * wave(30),
    aoa: 4 + 2 * wave(14),
    sideslip: 2 * wave(9),
    selAltitude: 3500,
    selAirspeed: 110,
    selHeading: 120,
    fdRoll: 15 * wave(20, 0.4),
    fdPitch: 5 * wave(14, 1.3),
    locDeviation: 0.6 * wave(25),
    gsDeviation: 0.5 * wave(18),
    vfe: 85,
    vne: 158,
    stall: 0,
    flightMode: 2,
    speedMode: 1,
    lnavMode: 3,
    vnavMode: 4,
    course: 60,
    bearing: 200,
    courseDeviation: 0.7 * wave(25),
    cdi: 1,
    distance: 12 + 8 * wave(60),
  };
}
