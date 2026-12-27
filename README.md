# Flight Instruments for Foxglove

Flight instrument panels for aerial vehicles, ported from the Qt widgets in
[QFlightinstruments](https://github.com/marek-cel/QFlightinstruments).

![Basic Six and EADI panels](docs/screenshot.png)

## Panels

|                                                                         | Panel                                                                       | Shows                                                      | Typical topic types                                                                         |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| <img src="docs/panels/eadi.png" width="120" alt="">                     | [EADI (Primary Flight Display)](docs/panels.md#eadi-primary-flight-display) | Horizon, speed and altitude tapes, vertical speed, heading | `Imu`, `VfrHud`, `Odometry`, `VehicleAttitude`, `VehicleLocalPosition`, `AirspeedValidated` |
| <img src="docs/panels/ehsi.png" width="120" alt="">                     | [EHSI (Horizontal Situation)](docs/panels.md#ehsi-horizontal-situation)     | Compass with course, deviation, bearing and distance       | `VfrHud`, `Odometry`, `VehicleAttitude`, `NavControllerOutput`                              |
| <img src="docs/panels/basic-six.png" width="120" alt="">                | [Basic Six](docs/panels.md#basic-six)                                       | All six gauges below in one panel                          | All types listed below                                                                      |
| <img src="docs/panels/attitude-indicator.png" width="120" alt="">       | [Attitude Indicator](docs/panels.md#attitude-indicator)                     | Roll and pitch                                             | `Imu`, `Odometry`, `PoseStamped`, `VehicleAttitude`                                         |
| <img src="docs/panels/altimeter.png" width="120" alt="">                | [Altimeter](docs/panels.md#altimeter)                                       | Altitude and altimeter setting                             | `VfrHud`, `Altitude`, `Altimeter` (Gazebo), `Odometry`, `VehicleLocalPosition`, `Float64`   |
| <img src="docs/panels/airspeed-indicator.png" width="120" alt="">       | [Airspeed Indicator](docs/panels.md#airspeed-indicator)                     | Airspeed in knots                                          | `VfrHud`, `AirspeedValidated`, `Odometry`, `TwistStamped`                                   |
| <img src="docs/panels/heading-indicator.png" width="120" alt="">        | [Heading Indicator](docs/panels.md#heading-indicator)                       | Compass heading                                            | `VfrHud`, `Imu`, `Odometry`, `VehicleAttitude`                                              |
| <img src="docs/panels/turn-coordinator.png" width="120" alt="">         | [Turn Coordinator](docs/panels.md#turn-coordinator)                         | Turn rate and slip / skid ball                             | `Imu`, `SensorCombined`                                                                     |
| <img src="docs/panels/vertical-speed-indicator.png" width="120" alt=""> | [Vertical Speed Indicator](docs/panels.md#vertical-speed-indicator)         | Climb rate                                                 | `VfrHud`, `Altimeter` (Gazebo), `VehicleLocalPosition`, `Float64`                           |

The topic types are examples: a panel accepts **any** message type that has a suitable number,
quaternion or vector field. Plain numbers work for every signal, e.g. `std_msgs/msg/Float32` or
`Float64` with the path `/my_altitude.data`. The path must end at the number: the topic name alone is
shown as INVALID. See the [panel reference](docs/panels.md) for each panel's signals, fields,
units and ranges.

These are for visualization and debugging, not for flying an aircraft.

## Install

```sh
npm install
npm run build -- --mode production
npm run local-install   # copies to ~/.foxglove-studio/extensions
```

Restart Foxglove desktop, then use **Add panel** and search for the panel name. Alternatively run
`npm run package` and drag the resulting `.foxe` file onto the app window.

To try it, open `examples/sample-flight.mcap`, add a panel and apply the MAVROS preset, or turn on
**Demo data** in the panel settings.

## Connecting data

In the panel settings, **Apply preset** fills in topics for:

| Preset                   | Topics                                                                                         |
| ------------------------ | ---------------------------------------------------------------------------------------------- |
| MAVROS                   | `/mavros/imu/data`, `/mavros/vfr_hud`                                                          |
| PX4 uXRCE-DDS            | `/fmu/out/vehicle_attitude`, `vehicle_local_position`, `airspeed_validated`, `sensor_combined` |
| ROS odometry + IMU       | `/odom`, `/imu/data`                                                                           |
| Gazebo (`ros_gz_bridge`) | `/altimeter`, `/imu`, `/model/vehicle/odometry`                                                |
| Gazebo + ArduPilot       | `/altimeter`, `/imu`                                                                           |

Or set each signal yourself:

- **Message path**: `/topic.field[0].sub`. Filters, slices and functions are not supported.
- **Source unit**: the unit and sign convention of the number in the message. Roll, pitch and heading
  can be read directly from a quaternion, in either the ROS (FLU to ENU) or the PX4 (FRD to NED)
  convention.
- **Display unit**: the unit of the instrument's scale, e.g. m/s instead of ft/min. **Unit system** under
  General switches all of them between US, European and metric units, see [display units](docs/units.md).
- **Fixed value**: used when there is no path, e.g. for Vne or the altimeter setting.

Notes:

- Some PX4 versions add a suffix to versioned topics, such as `vehicle_local_position_v1`. Adjust
  the paths if a signal reports NO DATA.
- PX4 altitude is `-z`, the height above the local origin and not above sea level.
- The ROS preset shows odometry speed as airspeed, and `/odom` heading is only relative to north
  if the odometry frame is ENU aligned.
- The Gazebo preset expects bridged topics; replace `vehicle` with your model's name. See
  [Gazebo](docs/panels.md#gazebo-ros_gz_interfaces) for the bridge command.
- Use the Gazebo + ArduPilot preset if turns are shown in the wrong direction, see
  [IMU orientation](docs/panels.md#imu-orientation).
- Optional EADI and EHSI symbols (bugs, flight director, deviation scales, flight path marker)
  appear only when their signal is configured.

A panel is dimmed, with the affected signals listed, when a signal has no data, is invalid (missing
field, NaN), or has had no message for **Stale after** seconds.

## Development

```sh
npm test               # production build, unit tests and visual tests
npm run lint
npm run build:assets   # after changing assets/svg
npm run sample         # regenerate the sample recording
npm run screenshots    # regenerate docs/panels/*.png
```

The visual tests need a browser once: `npx playwright install chromium-headless-shell`. They run the
built bundle and compare it with `tests/reference`, which was rendered by the original Qt widgets
using `tests/reference/render_reference.cpp`.

- `src/signals`: message paths, units, presets and the latest-value store
- `src/instruments`: one function per instrument from values to positioned layers
- `src/panel`: panel list, settings editor and React panel

An instrument is an `Instrument` object; add it to `PANELS` in `src/panel/panels.ts` to register it.

Differences from the Qt version: panels keep their aspect ratio, the altimeter's 100 ft hand moves
continuously (the original can read up to 1.5 ft high), and headings that round to 360 show as 000.
