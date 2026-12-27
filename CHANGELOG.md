# Changelog

## Unreleased

- Gazebo preset for topics bridged by `ros_gz_bridge`, including `ros_gz_interfaces/msg/Altimeter`
- Gazebo + ArduPilot preset, for models whose IMU has its z axis pointing down
- Display units: US, European and metric dials, tapes and readouts
- The EADI names the units of its tapes
- "Pressure display" is now the altimeter setting's display unit plus a "Standard pressure" switch. Saved
  layouts are converted
- Removed the "As is" source unit, which is replaced by display units

## 0.1.0

- EADI, EHSI and basic six panels ported from QFlightinstruments
