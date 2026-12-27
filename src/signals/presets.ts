import { SignalConfigs } from "./config";

/** Signals that are not listed keep their settings; an empty object clears them. */
export type Preset = { id: string; label: string; signals: SignalConfigs };

const MAVROS_ORIENTATION = "/mavros/imu/data.orientation";
const PX4_ATTITUDE = "/fmu/out/vehicle_attitude.q";
const PX4_POSITION = "/fmu/out/vehicle_local_position";
const GZ_ODOMETRY = "/model/vehicle/odometry";

export const PRESETS: readonly Preset[] = [
  {
    id: "mavros",
    label: "MAVROS (ArduPilot / PX4)",
    signals: {
      roll: { path: MAVROS_ORIENTATION, unit: "quat_enu" },
      pitch: { path: MAVROS_ORIENTATION, unit: "quat_enu" },
      heading: { path: "/mavros/vfr_hud.heading", unit: "deg" },
      altitude: { path: "/mavros/vfr_hud.altitude", unit: "m" },
      airspeed: { path: "/mavros/vfr_hud.airspeed", unit: "mps" },
      climbRate: { path: "/mavros/vfr_hud.climb", unit: "mps" },
      turnRate: { path: "/mavros/imu/data.angular_velocity.z", unit: "rps_left" },
      slipSkid: { path: "/mavros/imu/data.linear_acceleration.y", unit: "accel_flu" },
    },
  },
  {
    id: "px4",
    label: "PX4 uXRCE-DDS (px4_msgs)",
    signals: {
      roll: { path: PX4_ATTITUDE, unit: "quat_ned" },
      pitch: { path: PX4_ATTITUDE, unit: "quat_ned" },
      heading: { path: PX4_ATTITUDE, unit: "quat_ned" },
      altitude: { path: `${PX4_POSITION}.z`, unit: "m_down" },
      airspeed: {
        path: "/fmu/out/airspeed_validated.calibrated_airspeed_m_s",
        unit: "mps",
      },
      climbRate: { path: `${PX4_POSITION}.vz`, unit: "mps_down" },
      turnRate: { path: "/fmu/out/sensor_combined.gyro_rad[2]", unit: "rps" },
      slipSkid: { path: "/fmu/out/sensor_combined.accelerometer_m_s2[1]", unit: "accel_frd" },
    },
  },
  {
    id: "ros",
    label: "ROS odometry + IMU (/odom, /imu/data)",
    signals: {
      roll: { path: "/odom.pose.pose.orientation", unit: "quat_enu" },
      pitch: { path: "/odom.pose.pose.orientation", unit: "quat_enu" },
      heading: { path: "/odom.pose.pose.orientation", unit: "quat_enu" },
      altitude: { path: "/odom.pose.pose.position.z", unit: "m" },
      airspeed: { path: "/odom.twist.twist.linear", unit: "mps" },
      turnRate: { path: "/imu/data.angular_velocity.z", unit: "rps_left" },
      slipSkid: { path: "/imu/data.linear_acceleration.y", unit: "accel_flu" },
    },
  },
  {
    id: "gazebo",
    label: "Gazebo (ros_gz_bridge, ros_gz_interfaces)",
    signals: {
      // Not from the IMU: Gazebo reports its orientation relative to the initial pose by default.
      roll: { path: `${GZ_ODOMETRY}.pose.pose.orientation`, unit: "quat_enu" },
      pitch: { path: `${GZ_ODOMETRY}.pose.pose.orientation`, unit: "quat_enu" },
      heading: { path: `${GZ_ODOMETRY}.pose.pose.orientation`, unit: "quat_enu" },
      altitude: { path: "/altimeter.vertical_position", unit: "m" },
      airspeed: { path: `${GZ_ODOMETRY}.twist.twist.linear`, unit: "mps" },
      climbRate: { path: "/altimeter.vertical_velocity", unit: "mps" },
      turnRate: { path: "/imu.angular_velocity.z", unit: "rps_left" },
      slipSkid: { path: "/imu.linear_acceleration.y", unit: "accel_flu" },
    },
  },
  {
    id: "gazebo_ardupilot",
    label: "Gazebo + ArduPilot (/imu, /altimeter)",
    signals: {
      // ArduPilot's Gazebo models mount the IMU upside down: x forward, y right, z down.
      roll: { path: "/imu.orientation", unit: "quat_ned" },
      pitch: { path: "/imu.orientation", unit: "quat_ned" },
      heading: { path: "/imu.orientation", unit: "quat_ned" },
      altitude: { path: "/altimeter.vertical_position", unit: "m" },
      // Cleared, because no bridged topic has it and another preset may have set a path.
      airspeed: {},
      climbRate: { path: "/altimeter.vertical_velocity", unit: "mps" },
      turnRate: { path: "/imu.angular_velocity.z", unit: "rps" },
      slipSkid: { path: "/imu.linear_acceleration.y", unit: "accel_frd" },
    },
  },
];
