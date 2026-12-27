# Display units

Every panel can be drawn in US or European units. Two settings are involved:

- **Source unit** describes the number in the message. ROS and PX4 nearly always use metres and m/s.
- **Display unit** selects the scale of the instrument. The dial, tape, numbers and unit names change;
  the message does not matter.

For example, for a drone climbing at 5 m/s, set the climb rate's source unit to m/s because that is
what the topic contains. With display unit ft/min the needle shows 984 ft/min, and with m/s it
points at 5 on a dial marked in metres per second.

**Unit system** under General sets all display units at once:

| Unit system              | Altitude | Speed | Vertical speed | Altimeter setting | Distance |
| ------------------------ | -------- | ----- | -------------- | ----------------- | -------- |
| US (default)             | ft       | kt    | ft/min         | inHg              | NM       |
| Europe, powered aircraft | ft       | kt    | ft/min         | hPa               | NM       |
| Europe, metric / gliders | m        | km/h  | m/s            | hPa               | km       |
| Drone, metric            | m        | m/s   | m/s            | hPa               | km       |

Single units can be changed next to the source unit of altitude, airspeed, climb rate, altimeter
setting and distance. Airspeed is also available in mph, as on older US light aircraft. Related
signals, such as selected altitude or Vne, follow. Fixed values are entered in the display unit.

Attitude, heading and turn rate are in degrees everywhere, so those instruments do not change.

| Metric                                                                 | Drone                                                                |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------- |
| <img src="panels/basic-six-metric.png" width="450" alt="Metric dials"> | <img src="panels/basic-six-drone.png" width="450" alt="Drone dials"> |
| <img src="panels/eadi-metric.png" width="300" alt="Metric EADI">       | <img src="panels/eadi-drone.png" width="300" alt="Drone EADI">       |

## What is used in practice

- **"European" does not mean metric.** Powered aircraft in Europe fly in feet, knots and ft/min like
  US ones. The visible difference is the altimeter setting: hPa instead of inHg.
- **Metric instruments** are common in European gliders and microlights, and metres are used for flight
  levels in China, Mongolia and some other countries [1]. ICAO recommends metres and km/h, although feet and
  knots remain dominant [1] [2].
- **Airliners and glass cockpits** keep the feet tape and add a metric readout on request [3] [4]. The EADI
  here switches the whole tape instead, so that the scale and the readout agree.

## How the metric dials are designed

| Instrument            | Scale                                                                      | Follows                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Altimeter, m          | Long hand 1,000 m per turn, marks every 10 m; short hand 10,000 m per turn | Winter 4 FGH 10: two pointers, 0-1000-10 000 m, "large pointer 10 m, small pointer 100 m" [5]. Theirs has 0 at the bottom |
| Altimeter window, hPa | 940 to 1050 hPa                                                            | Same instrument, "940 to 1050 millibars" [5]                                                                              |
| Vertical speed, m/s   | ±10 m/s, linear, 0 at 9 o'clock, numbered 2 4 6 8 10                       | Winter 5 VM ±10 m/s, sold for powered aircraft next to a ±2,000 ft/min version [6]                                        |
| Airspeed, km/h, mph   | The original dial renumbered                                               | The arcs mark the same speeds of the same aircraft (Vs0 40, Vs1 45, Vfe 85, Vno 130, Vne 158 kt), so they do not move     |
| Airspeed, m/s         | 0 to 60 m/s, linear, no arcs                                               | Not an aviation standard. The knots dial starts at 40 kt (21 m/s), faster than most drones fly                            |
| EADI tapes            | Numbers every 100 m; 40 km/h, 20 mph or 10 m/s                             | Same spacing of marks as the original                                                                                     |
| EADI vertical speed   | Numbered 5, 10 and 30 m/s                                                  | Close to the original's 1, 2 and 6 thousand ft/min                                                                        |

The metric altimeter has no third pointer, so read it up to 10,000 m.

## Sources

1. [Flight level](https://en.wikipedia.org/wiki/Flight_level), Wikipedia, which cites ICAO Annex 5
2. [Airspeed indicator](https://en.wikipedia.org/wiki/Airspeed_indicator), Wikipedia
3. [Garmin G1000 reference guide](https://www.manualslib.com/manual/1564436/Garmin-G1000.html?page=17),
   metric altitude overlay
4. [737 flight crew operations manual](https://manualshive.com/en/manual/gol/737-8/2239148?page=1240),
   altitude in metres
5. [Winter altimeters](https://shop.streckenflug.at/images/winter_hm.pdf), manufacturer's data sheet
6. [Winter variometers](https://shop.streckenflug.at/images/winter_va.pdf), manufacturer's data sheet
