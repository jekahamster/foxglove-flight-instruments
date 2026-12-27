# Panel reference

## What data the panels accept

No panel is tied to a topic or message type. Each **signal** (roll, altitude, ...) has its own
message path, so one panel can combine several topics. What matters is the type of the **field** the
path points to:

| Field type                                                                          | Accepted by                                                                                               |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Number: any `float` or `int` type, including 64-bit                                 | Every signal                                                                                              |
| `bool`                                                                              | Stall warning; other signals read it as 0 or 1                                                            |
| Quaternion: `{x, y, z, w}` object (ROS) or `float[4]` in `[w, x, y, z]` order (PX4) | Roll, pitch, heading, course, bearing, selected heading, flight director, with a "Quaternion" source unit |
| Vector: `{x, y, z}` object or number array                                          | Airspeed, selected airspeed, Vfe, Vne: the magnitude is shown                                             |

Strings, NaN and missing fields are shown as INVALID. Any encoding Foxglove can decode works (ROS 1,
ROS 2, Protobuf, JSON, ...).

For example, all of these are valid for roll:

| Topic type                      | Message path                  | Source unit                  |
| ------------------------------- | ----------------------------- | ---------------------------- |
| `sensor_msgs/msg/Imu`           | `/imu/data.orientation`       | Quaternion, FLU to ENU (ROS) |
| `nav_msgs/msg/Odometry`         | `/odom.pose.pose.orientation` | Quaternion, FLU to ENU (ROS) |
| `geometry_msgs/msg/PoseStamped` | `/pose.pose.orientation`      | Quaternion, FLU to ENU (ROS) |
| `px4_msgs/msg/VehicleAttitude`  | `/fmu/out/vehicle_attitude.q` | Quaternion, FRD to NED (PX4) |
| `std_msgs/msg/Float64`          | `/roll.data`                  | Degrees or Radians           |

### Main signals and typical topic types

The last three columns are the fields used by the presets. "-" means the preset leaves it unset.

| Signal            | Source units                                | MAVROS                                         | PX4 (`px4_msgs/msg/...`)                       | ROS                                              |
| ----------------- | ------------------------------------------- | ---------------------------------------------- | ---------------------------------------------- | ------------------------------------------------ |
| Roll, pitch       | deg, rad, quaternion                        | `sensor_msgs/msg/Imu` `.orientation`           | `VehicleAttitude` `.q`                         | `nav_msgs/msg/Odometry` `.pose.pose.orientation` |
| Heading           | deg, rad, centidegrees, ENU yaw, quaternion | `mavros_msgs/msg/VfrHud` `.heading`            | `VehicleAttitude` `.q`                         | `nav_msgs/msg/Odometry` `.pose.pose.orientation` |
| Altitude          | ft, m, m down (NED), mm                     | `mavros_msgs/msg/VfrHud` `.altitude`           | `VehicleLocalPosition` `.z`                    | `nav_msgs/msg/Odometry` `.pose.pose.position.z`  |
| Airspeed          | kt, m/s, km/h, mph                          | `mavros_msgs/msg/VfrHud` `.airspeed`           | `AirspeedValidated` `.calibrated_airspeed_m_s` | `nav_msgs/msg/Odometry` `.twist.twist.linear`    |
| Climb rate        | ft/min, m/s, m/s down (NED)                 | `mavros_msgs/msg/VfrHud` `.climb`              | `VehicleLocalPosition` `.vz`                   | -                                                |
| Turn rate         | deg/s, rad/s, either sign                   | `sensor_msgs/msg/Imu` `.angular_velocity.z`    | `SensorCombined` `.gyro_rad[2]`                | `sensor_msgs/msg/Imu` `.angular_velocity.z`      |
| Slip / skid       | deg, rad, lateral acceleration in m/s²      | `sensor_msgs/msg/Imu` `.linear_acceleration.y` | `SensorCombined` `.accelerometer_m_s2[1]`      | `sensor_msgs/msg/Imu` `.linear_acceleration.y`   |
| Altimeter setting | inHg, hPa, Pa                               | -                                              | -                                              | -                                                |

Any signal can also be a fixed value instead of a path.

## EADI (Primary Flight Display)

<img src="panels/eadi.png" width="400" alt="EADI panel">

An airliner-style display with everything needed to follow a flight in one panel: artificial horizon
in the middle, airspeed tape on the left, altitude tape and vertical speed on the right, heading at
the bottom, and autopilot mode annunciations at the top.

Uses all the [main signals](#main-signals-and-typical-topic-types), plus the optional ones below.
Optional symbols are hidden until configured.

| Optional signal                      | Shows                                              | Field and unit                                                                 |
| ------------------------------------ | -------------------------------------------------- | ------------------------------------------------------------------------------ |
| Mach number                          | Readout under the speed tape                       | Number                                                                         |
| Angle of attack, sideslip            | Flight path marker, crossed out beyond ±15° / ±10° | Number, deg or rad                                                             |
| Selected altitude, airspeed, heading | Magenta bugs and readouts                          | As altitude, airspeed, heading                                                 |
| Flight director roll, pitch          | Magenta command bars                               | As roll, pitch                                                                 |
| Localizer, glideslope deviation      | Green dots on the deviation scales                 | Number, -1 to 1 or percent                                                     |
| Vfe, Vne                             | Limits on the speed tape                           | As airspeed; usually a fixed value                                             |
| Stall warning                        | Red STALL text                                     | `bool`, or a number other than 0                                               |
| Flight mode                          | `FD`, `CMD`                                        | Number: 0 off, 1 FD, 2 CMD                                                     |
| Speed mode                           | `FMC SPD`                                          | Number: 0 off, 1 FMC SPD                                                       |
| LNAV mode                            | Lateral mode                                       | Number: 0 off, 1 HDG, 2 NAV, 3 NAV armed, 4 APR, 5 APR armed, 6 BC, 7 BC armed |
| VNAV mode                            | Vertical mode                                      | Number: 0 off, 1 ALT, 2 IAS, 3 VS, 4 ALT SEL, 5 GS, 6 GS armed                 |

Range: altitude 0 to 99,999 ft (negative altitude shows 0), climb rate ±6,800 ft/min, turn rate
±6 deg/s. **Pressure display** in the settings switches the altimeter setting between inHg, millibar
and STD.

## EHSI (Horizontal Situation)

<img src="panels/ehsi.png" width="400" alt="EHSI panel">

A rotating compass seen from above, for navigation: where the vehicle is heading, the course to
follow, how far off that course it is, and the direction and distance to a station or waypoint.

| Signal           | Shows                                       | Field and unit                                            |
| ---------------- | ------------------------------------------- | --------------------------------------------------------- |
| Heading          | Compass rose                                | See [main signals](#main-signals-and-typical-topic-types) |
| Selected heading | Magenta bug and `HDG` readout               | As heading                                                |
| Course           | Green arrow and `CRS` readout               | As heading                                                |
| Course deviation | Offset of the green center bar              | Number, -1 to 1 or percent                                |
| TO / FROM flag   | Direction arrow on the bar; 0 hides the bar | Number: 0 off, 1 TO, 2 FROM                               |
| Bearing          | White arrow                                 | As heading                                                |
| Distance         | `NM` readout                                | Number in NM, m or km                                     |

The presets only set heading. With ArduPilot or PX4 through MAVROS,
`mavros_msgs/msg/NavControllerOutput` can supply the rest: `.nav_bearing` for course,
`.target_bearing` for bearing (both in degrees), and `.wp_dist` for distance (in metres).

## Basic Six

<img src="panels/basic-six.png" width="600" alt="Basic Six panel">

The six classic cockpit gauges in one panel, sharing one set of signals. The grid adapts to the
panel's shape. Accepts every [main signal](#main-signals-and-typical-topic-types). Each gauge is
described below and is also available as its own panel.

## Attitude Indicator

<img src="panels/attitude-indicator.png" width="240" alt="Attitude Indicator panel">

Artificial horizon: the vehicle's bank and nose up or down angle.

- **Signals**: roll, pitch
- **Typical topic types**: `sensor_msgs/msg/Imu`, `nav_msgs/msg/Odometry`,
  `geometry_msgs/msg/PoseStamped`, `px4_msgs/msg/VehicleAttitude`
- **Range**: roll ±180°, pitch ±25°. Use the EADI for larger pitch angles.

## Altimeter

<img src="panels/altimeter.png" width="240" alt="Altimeter panel">

Altitude in feet. The long hand shows hundreds, the short hand thousands, and the outer pointer tens
of thousands. The window on the right shows the altimeter setting; it does not correct the altitude.

- **Signals**: altitude, altimeter setting (optional, 29.92 inHg when unset)
- **Typical topic types**: `mavros_msgs/msg/VfrHud`, `mavros_msgs/msg/Altitude` (`.amsl` or
  `.relative`), `px4_msgs/msg/VehicleLocalPosition`, `nav_msgs/msg/Odometry`
- **Range**: altimeter setting 28.0 to 31.5 inHg

## Airspeed Indicator

<img src="panels/airspeed-indicator.png" width="240" alt="Airspeed Indicator panel">

Airspeed in knots. The colored arcs are part of the artwork, are those of a light aircraft, and
cannot be changed.

- **Signals**: airspeed
- **Typical topic types**: `mavros_msgs/msg/VfrHud`, `px4_msgs/msg/AirspeedValidated`,
  `nav_msgs/msg/Odometry` or `geometry_msgs/msg/TwistStamped` (`.twist.linear`) for the magnitude of
  the velocity
- **Range**: 0 to 235 kt

## Heading Indicator

<img src="panels/heading-indicator.png" width="240" alt="Heading Indicator panel">

Compass card that rotates under a fixed aircraft symbol. The heading is read at the top, in tens of
degrees.

- **Signals**: heading
- **Typical topic types**: `mavros_msgs/msg/VfrHud`, `sensor_msgs/msg/Imu`, `nav_msgs/msg/Odometry`,
  `px4_msgs/msg/VehicleAttitude`

## Turn Coordinator

<img src="panels/turn-coordinator.png" width="240" alt="Turn Coordinator panel">

The aircraft symbol tilts with the rate of turn; its wing meets the lower mark at 3 deg/s, a full
circle in two minutes. The ball shows whether the turn is coordinated: it stays centered when it is.

- **Signals**: turn rate, slip / skid
- **Typical topic types**: `sensor_msgs/msg/Imu`, `px4_msgs/msg/SensorCombined`
- **Range**: turn rate ±6 deg/s, slip ±15°
- The presets use the body yaw rate, which is close to the turn rate at small bank angles, and derive
  slip from lateral acceleration.

## Vertical Speed Indicator

<img src="panels/vertical-speed-indicator.png" width="240" alt="Vertical Speed Indicator panel">

Climb or descent rate, marked in hundreds of feet per minute. The needle points left in level flight.

- **Signals**: climb rate
- **Typical topic types**: `mavros_msgs/msg/VfrHud`, `px4_msgs/msg/VehicleLocalPosition`,
  `nav_msgs/msg/Odometry` (`.twist.twist.linear.z`, if the twist is not rotated with the body)
- **Range**: ±2,000 ft/min
