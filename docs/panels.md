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

Each panel below has a table of accepted topic types with their full names. The tables list common
types, not all of them: any type with a suitable field works. In ROS 1 the names have no `/msg/`, e.g.
`sensor_msgs/Imu`.

### Gazebo (`ros_gz_interfaces`)

The Gazebo preset reads topics bridged to ROS 2 by `ros_gz_bridge`:

| Signal               | Topic type                        | Message path                                    |
| -------------------- | --------------------------------- | ----------------------------------------------- |
| Altitude             | `ros_gz_interfaces/msg/Altimeter` | `/altimeter.vertical_position`                  |
| Climb rate           | `ros_gz_interfaces/msg/Altimeter` | `/altimeter.vertical_velocity`                  |
| Roll, pitch, heading | `nav_msgs/msg/Odometry`           | `/model/vehicle/odometry.pose.pose.orientation` |
| Airspeed             | `nav_msgs/msg/Odometry`           | `/model/vehicle/odometry.twist.twist.linear`    |
| Turn rate            | `sensor_msgs/msg/Imu`             | `/imu.angular_velocity.z`                       |
| Slip / skid          | `sensor_msgs/msg/Imu`             | `/imu.linear_acceleration.y`                    |

```sh
ros2 run ros_gz_bridge parameter_bridge \
  /altimeter@ros_gz_interfaces/msg/Altimeter[gz.msgs.Altimeter \
  /imu@sensor_msgs/msg/Imu[gz.msgs.IMU \
  /model/vehicle/odometry@nav_msgs/msg/Odometry[gz.msgs.Odometry
```

- Change the topics to match your model and the `<topic>` of its sensors.
- The world needs the altimeter and IMU sensor systems, and the model the `OdometryPublisher` system
  with `<dimensions>3</dimensions>`; its default of 2 is for ground vehicles.
- `vertical_position` is relative to `vertical_reference`, not to sea level.
- The airspeed shown is the speed over ground, so it ignores wind.
- To show elements of a `ros_gz_interfaces/msg/Float32Array`, index them: `/topic.data[0]`.

#### IMU orientation

The Gazebo preset expects an IMU with ROS axes: x forward, y left, z up. ArduPilot's Gazebo models,
such as the Iris, mount it upside down: x forward, y right, z down. Turns, pitch and heading then
appear reversed. To tell which one you have, look at `/imu.linear_acceleration.z` while the vehicle
is level and not accelerating:

| Value      | IMU axes        | Preset             | Source units                                                     |
| ---------- | --------------- | ------------------ | ---------------------------------------------------------------- |
| About +9.8 | z up (FLU, ROS) | Gazebo             | "FLU to ENU (ROS)", "+ left (FLU z, ROS)", "+ left (FLU y, ROS)" |
| About -9.8 | z down (FRD)    | Gazebo + ArduPilot | "FRD to NED (PX4)", "+ right (FRD z)", "+ right (FRD y, PX4)"    |

The Gazebo + ArduPilot preset reads only `/imu` and `/altimeter`. Its heading is relative to the
direction the vehicle started in unless the IMU sensor has an `<orientation_reference_frame>`, and it
clears airspeed, because the IMU does not measure it.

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
±6 deg/s. **Standard pressure** in the settings shows STD instead of the altimeter setting.
The tapes and vertical speed scale can also be metric, see [display units](units.md).

### Accepted topic types: EADI

| Topic type                                     | Signals it can supply                                                   |
| ---------------------------------------------- | ----------------------------------------------------------------------- |
| `sensor_msgs/msg/Imu`                          | Roll, pitch, heading, turn rate, slip / skid                            |
| `nav_msgs/msg/Odometry`                        | Roll, pitch, altitude, airspeed, heading, turn rate, climb rate         |
| `geometry_msgs/msg/PoseStamped`                | Roll, pitch, altitude, heading                                          |
| `geometry_msgs/msg/PoseWithCovarianceStamped`  | Roll, pitch, heading                                                    |
| `geometry_msgs/msg/QuaternionStamped`          | Roll, pitch, heading                                                    |
| `px4_msgs/msg/VehicleAttitude`                 | Roll, pitch, heading                                                    |
| `std_msgs/msg/Float32`                         | Every signal, one number each                                           |
| `std_msgs/msg/Float64`                         | Every signal, one number each                                           |
| `ros_gz_interfaces/msg/Float32Array`           | Every signal, one number each                                           |
| `mavros_msgs/msg/VfrHud`                       | Altitude, airspeed, heading, climb rate                                 |
| `mavros_msgs/msg/Altitude`                     | Altitude                                                                |
| `ros_gz_interfaces/msg/Altimeter`              | Altitude, climb rate                                                    |
| `sensor_msgs/msg/NavSatFix`                    | Altitude                                                                |
| `px4_msgs/msg/VehicleLocalPosition`            | Altitude, heading, climb rate                                           |
| `px4_msgs/msg/AirspeedValidated`               | Airspeed                                                                |
| `geometry_msgs/msg/TwistStamped`               | Airspeed, turn rate, climb rate                                         |
| `geometry_msgs/msg/TwistWithCovarianceStamped` | Airspeed                                                                |
| `px4_msgs/msg/SensorCombined`                  | Turn rate, slip / skid                                                  |
| `px4_msgs/msg/VehicleAngularVelocity`          | Turn rate                                                               |
| `mavros_msgs/msg/NavControllerOutput`          | Flight director roll (`.nav_roll`) and pitch (`.nav_pitch`), in degrees |
| `std_msgs/msg/Bool`                            | Stall warning (`.data`)                                                 |

The fields and units are in the tables of the individual gauges below.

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
| Distance         | `NM` or `km` readout                        | Number in NM, m or km                                     |

The presets only set heading. With ArduPilot or PX4 through MAVROS,
`mavros_msgs/msg/NavControllerOutput` can supply the rest: `.nav_bearing` for course,
`.target_bearing` for bearing (both in degrees), and `.wp_dist` for distance (in metres).

### Accepted topic types: EHSI

| Signal                                             | Topic type                                    | Field                    | Source unit                   |
| -------------------------------------------------- | --------------------------------------------- | ------------------------ | ----------------------------- |
| Heading                                            | `mavros_msgs/msg/VfrHud`                      | `.heading`               | Degrees, clockwise from north |
| Heading                                            | `sensor_msgs/msg/Imu`                         | `.orientation`           | Quaternion, FLU to ENU (ROS)  |
| Heading                                            | `nav_msgs/msg/Odometry`                       | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS)  |
| Heading                                            | `geometry_msgs/msg/PoseStamped`               | `.pose.orientation`      | Quaternion, FLU to ENU (ROS)  |
| Heading                                            | `geometry_msgs/msg/PoseWithCovarianceStamped` | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS)  |
| Heading                                            | `geometry_msgs/msg/QuaternionStamped`         | `.quaternion`            | Quaternion, FLU to ENU (ROS)  |
| Heading                                            | `px4_msgs/msg/VehicleAttitude`                | `.q`                     | Quaternion, FRD to NED (PX4)  |
| Heading                                            | `px4_msgs/msg/VehicleLocalPosition`           | `.heading`               | Radians, clockwise from north |
| Heading                                            | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Heading                                            | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Heading                                            | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |
| Course                                             | `mavros_msgs/msg/NavControllerOutput`         | `.nav_bearing`           | Degrees, clockwise from north |
| Course                                             | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Course                                             | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Course                                             | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |
| Bearing                                            | `mavros_msgs/msg/NavControllerOutput`         | `.target_bearing`        | Degrees, clockwise from north |
| Bearing                                            | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Bearing                                            | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Bearing                                            | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |
| Distance                                           | `mavros_msgs/msg/NavControllerOutput`         | `.wp_dist`               | Metres                        |
| Distance                                           | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Distance                                           | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Distance                                           | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |
| Selected heading, course deviation, TO / FROM flag | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Selected heading, course deviation, TO / FROM flag | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Selected heading, course deviation, TO / FROM flag | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |

## Basic Six

<img src="panels/basic-six.png" width="600" alt="Basic Six panel">

The six classic cockpit gauges in one panel, sharing one set of signals. The grid adapts to the
panel's shape. Accepts every [main signal](#main-signals-and-typical-topic-types). Each gauge is
described below and is also available as its own panel.

### Accepted topic types: Basic Six

| Topic type                                     | Signals it can supply                                           |
| ---------------------------------------------- | --------------------------------------------------------------- |
| `sensor_msgs/msg/Imu`                          | Roll, pitch, heading, turn rate, slip / skid                    |
| `nav_msgs/msg/Odometry`                        | Roll, pitch, altitude, airspeed, heading, turn rate, climb rate |
| `geometry_msgs/msg/PoseStamped`                | Roll, pitch, altitude, heading                                  |
| `geometry_msgs/msg/PoseWithCovarianceStamped`  | Roll, pitch, heading                                            |
| `geometry_msgs/msg/QuaternionStamped`          | Roll, pitch, heading                                            |
| `px4_msgs/msg/VehicleAttitude`                 | Roll, pitch, heading                                            |
| `std_msgs/msg/Float32`                         | Every signal, one number each                                   |
| `std_msgs/msg/Float64`                         | Every signal, one number each                                   |
| `ros_gz_interfaces/msg/Float32Array`           | Every signal, one number each                                   |
| `mavros_msgs/msg/VfrHud`                       | Altitude, airspeed, heading, climb rate                         |
| `mavros_msgs/msg/Altitude`                     | Altitude                                                        |
| `ros_gz_interfaces/msg/Altimeter`              | Altitude, climb rate                                            |
| `sensor_msgs/msg/NavSatFix`                    | Altitude                                                        |
| `px4_msgs/msg/VehicleLocalPosition`            | Altitude, heading, climb rate                                   |
| `px4_msgs/msg/AirspeedValidated`               | Airspeed                                                        |
| `geometry_msgs/msg/TwistStamped`               | Airspeed, turn rate, climb rate                                 |
| `geometry_msgs/msg/TwistWithCovarianceStamped` | Airspeed                                                        |
| `px4_msgs/msg/SensorCombined`                  | Turn rate, slip / skid                                          |
| `px4_msgs/msg/VehicleAngularVelocity`          | Turn rate                                                       |

The fields and units are in the tables of the individual gauges below.

## Attitude Indicator

<img src="panels/attitude-indicator.png" width="240" alt="Attitude Indicator panel">

Artificial horizon: the vehicle's bank and nose up or down angle.

- **Signals**: roll, pitch
- **Range**: roll ±180°, pitch ±25°. Use the EADI for larger pitch angles.

### Accepted topic types: Attitude Indicator

| Signal      | Topic type                                    | Field                    | Source unit                  |
| ----------- | --------------------------------------------- | ------------------------ | ---------------------------- |
| Roll, pitch | `sensor_msgs/msg/Imu`                         | `.orientation`           | Quaternion, FLU to ENU (ROS) |
| Roll, pitch | `nav_msgs/msg/Odometry`                       | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS) |
| Roll, pitch | `geometry_msgs/msg/PoseStamped`               | `.pose.orientation`      | Quaternion, FLU to ENU (ROS) |
| Roll, pitch | `geometry_msgs/msg/PoseWithCovarianceStamped` | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS) |
| Roll, pitch | `geometry_msgs/msg/QuaternionStamped`         | `.quaternion`            | Quaternion, FLU to ENU (ROS) |
| Roll, pitch | `px4_msgs/msg/VehicleAttitude`                | `.q`                     | Quaternion, FRD to NED (PX4) |
| Roll, pitch | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data            |
| Roll, pitch | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data            |
| Roll, pitch | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data            |

## Altimeter

<img src="panels/altimeter.png" width="240" alt="Altimeter panel">

Altitude in feet or [metres](units.md). On the feet dial, the long hand shows hundreds, the short hand thousands, and the outer pointer tens
of thousands. The window on the right shows the altimeter setting; it does not correct the altitude.

- **Signals**: altitude, altimeter setting (optional, 29.92 inHg when unset)
- **Range**: altimeter setting 28.0 to 31.5 inHg or 940 to 1050 hPa

### Accepted topic types: Altimeter

| Signal            | Topic type                           | Field                   | Source unit            |
| ----------------- | ------------------------------------ | ----------------------- | ---------------------- |
| Altitude          | `mavros_msgs/msg/VfrHud`             | `.altitude`             | Metres                 |
| Altitude          | `mavros_msgs/msg/Altitude`           | `.amsl`                 | Metres                 |
| Altitude          | `mavros_msgs/msg/Altitude`           | `.relative`             | Metres                 |
| Altitude          | `ros_gz_interfaces/msg/Altimeter`    | `.vertical_position`    | Metres                 |
| Altitude          | `sensor_msgs/msg/NavSatFix`          | `.altitude`             | Metres                 |
| Altitude          | `nav_msgs/msg/Odometry`              | `.pose.pose.position.z` | Metres                 |
| Altitude          | `geometry_msgs/msg/PoseStamped`      | `.pose.position.z`      | Metres                 |
| Altitude          | `px4_msgs/msg/VehicleLocalPosition`  | `.z`                    | Metres, + down (NED z) |
| Altitude          | `std_msgs/msg/Float32`               | `.data`                 | Unit of your data      |
| Altitude          | `std_msgs/msg/Float64`               | `.data`                 | Unit of your data      |
| Altitude          | `ros_gz_interfaces/msg/Float32Array` | `.data[0]`              | Unit of your data      |
| Altimeter setting | `std_msgs/msg/Float32`               | `.data`                 | Unit of your data      |
| Altimeter setting | `std_msgs/msg/Float64`               | `.data`                 | Unit of your data      |
| Altimeter setting | `ros_gz_interfaces/msg/Float32Array` | `.data[0]`              | Unit of your data      |

`NavSatFix` altitude is above the WGS 84 ellipsoid, not above sea level.

## Airspeed Indicator

<img src="panels/airspeed-indicator.png" width="240" alt="Airspeed Indicator panel">

Airspeed in knots, [km/h, mph or m/s](units.md). The colored arcs are part of the artwork, are those of a light aircraft, and
cannot be changed.

- **Signals**: airspeed
- **Range**: 0 to 235 kt (435 km/h, 270 mph), or 0 to 60 m/s on the m/s dial

### Accepted topic types: Airspeed Indicator

| Signal   | Topic type                                     | Field                      | Source unit       |
| -------- | ---------------------------------------------- | -------------------------- | ----------------- |
| Airspeed | `mavros_msgs/msg/VfrHud`                       | `.airspeed`                | m/s               |
| Airspeed | `px4_msgs/msg/AirspeedValidated`               | `.calibrated_airspeed_m_s` | m/s               |
| Airspeed | `nav_msgs/msg/Odometry`                        | `.twist.twist.linear`      | m/s               |
| Airspeed | `geometry_msgs/msg/TwistStamped`               | `.twist.linear`            | m/s               |
| Airspeed | `geometry_msgs/msg/TwistWithCovarianceStamped` | `.twist.twist.linear`      | m/s               |
| Airspeed | `std_msgs/msg/Float32`                         | `.data`                    | Unit of your data |
| Airspeed | `std_msgs/msg/Float64`                         | `.data`                    | Unit of your data |
| Airspeed | `ros_gz_interfaces/msg/Float32Array`           | `.data[0]`                 | Unit of your data |

`Odometry` and the twist types show the magnitude of the velocity, which is not true airspeed in wind.

## Heading Indicator

<img src="panels/heading-indicator.png" width="240" alt="Heading Indicator panel">

Compass card that rotates under a fixed aircraft symbol. The heading is read at the top, in tens of
degrees.

- **Signals**: heading

### Accepted topic types: Heading Indicator

| Signal  | Topic type                                    | Field                    | Source unit                   |
| ------- | --------------------------------------------- | ------------------------ | ----------------------------- |
| Heading | `mavros_msgs/msg/VfrHud`                      | `.heading`               | Degrees, clockwise from north |
| Heading | `sensor_msgs/msg/Imu`                         | `.orientation`           | Quaternion, FLU to ENU (ROS)  |
| Heading | `nav_msgs/msg/Odometry`                       | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS)  |
| Heading | `geometry_msgs/msg/PoseStamped`               | `.pose.orientation`      | Quaternion, FLU to ENU (ROS)  |
| Heading | `geometry_msgs/msg/PoseWithCovarianceStamped` | `.pose.pose.orientation` | Quaternion, FLU to ENU (ROS)  |
| Heading | `geometry_msgs/msg/QuaternionStamped`         | `.quaternion`            | Quaternion, FLU to ENU (ROS)  |
| Heading | `px4_msgs/msg/VehicleAttitude`                | `.q`                     | Quaternion, FRD to NED (PX4)  |
| Heading | `px4_msgs/msg/VehicleLocalPosition`           | `.heading`               | Radians, clockwise from north |
| Heading | `std_msgs/msg/Float32`                        | `.data`                  | Unit of your data             |
| Heading | `std_msgs/msg/Float64`                        | `.data`                  | Unit of your data             |
| Heading | `ros_gz_interfaces/msg/Float32Array`          | `.data[0]`               | Unit of your data             |

ROS orientations give a true heading only if their frame is ENU aligned.

## Turn Coordinator

<img src="panels/turn-coordinator.png" width="240" alt="Turn Coordinator panel">

The aircraft symbol tilts with the rate of turn; its wing meets the lower mark at 3 deg/s, a full
circle in two minutes. The ball shows whether the turn is coordinated: it stays centered when it is.

- **Signals**: turn rate, slip / skid
- **Range**: turn rate ±6 deg/s, slip ±15°
- The presets use the body yaw rate, which is close to the turn rate at small bank angles, and derive
  slip from lateral acceleration.

### Accepted topic types: Turn Coordinator

| Signal      | Topic type                            | Field                    | Source unit                               |
| ----------- | ------------------------------------- | ------------------------ | ----------------------------------------- |
| Turn rate   | `sensor_msgs/msg/Imu`                 | `.angular_velocity.z`    | rad/s, + left (FLU z, ROS)                |
| Turn rate   | `nav_msgs/msg/Odometry`               | `.twist.twist.angular.z` | rad/s, + left (FLU z, ROS)                |
| Turn rate   | `geometry_msgs/msg/TwistStamped`      | `.twist.angular.z`       | rad/s, + left (FLU z, ROS)                |
| Turn rate   | `px4_msgs/msg/SensorCombined`         | `.gyro_rad[2]`           | rad/s, + right (FRD z)                    |
| Turn rate   | `px4_msgs/msg/VehicleAngularVelocity` | `.xyz[2]`                | rad/s, + right (FRD z)                    |
| Turn rate   | `std_msgs/msg/Float32`                | `.data`                  | Unit of your data                         |
| Turn rate   | `std_msgs/msg/Float64`                | `.data`                  | Unit of your data                         |
| Turn rate   | `ros_gz_interfaces/msg/Float32Array`  | `.data[0]`               | Unit of your data                         |
| Slip / skid | `sensor_msgs/msg/Imu`                 | `.linear_acceleration.y` | Lateral accel. m/s², + left (FLU y, ROS)  |
| Slip / skid | `px4_msgs/msg/SensorCombined`         | `.accelerometer_m_s2[1]` | Lateral accel. m/s², + right (FRD y, PX4) |
| Slip / skid | `std_msgs/msg/Float32`                | `.data`                  | Unit of your data                         |
| Slip / skid | `std_msgs/msg/Float64`                | `.data`                  | Unit of your data                         |
| Slip / skid | `ros_gz_interfaces/msg/Float32Array`  | `.data[0]`               | Unit of your data                         |

## Vertical Speed Indicator

<img src="panels/vertical-speed-indicator.png" width="240" alt="Vertical Speed Indicator panel">

Climb or descent rate, marked in hundreds of feet per minute or in [m/s](units.md). The needle points left in level flight.

- **Signals**: climb rate
- **Range**: ±2,000 ft/min or ±10 m/s

### Accepted topic types: Vertical Speed Indicator

| Signal     | Topic type                           | Field                   | Source unit          |
| ---------- | ------------------------------------ | ----------------------- | -------------------- |
| Climb rate | `mavros_msgs/msg/VfrHud`             | `.climb`                | m/s                  |
| Climb rate | `ros_gz_interfaces/msg/Altimeter`    | `.vertical_velocity`    | m/s                  |
| Climb rate | `nav_msgs/msg/Odometry`              | `.twist.twist.linear.z` | m/s                  |
| Climb rate | `geometry_msgs/msg/TwistStamped`     | `.twist.linear.z`       | m/s                  |
| Climb rate | `px4_msgs/msg/VehicleLocalPosition`  | `.vz`                   | m/s, + down (NED vz) |
| Climb rate | `std_msgs/msg/Float32`               | `.data`                 | Unit of your data    |
| Climb rate | `std_msgs/msg/Float64`               | `.data`                 | Unit of your data    |
| Climb rate | `ros_gz_interfaces/msg/Float32Array` | `.data[0]`              | Unit of your data    |

`Odometry` and `TwistStamped` are correct only if the twist is not rotated with the body.
