// Writes examples/sample-flight.mcap: 60 s of synthetic flight on MAVROS topics, so that the
// "MAVROS" preset works on it unchanged.
import fs from "node:fs";
import path from "node:path";
import { McapWriter } from "@mcap/core";

const RATE = 30;
const DURATION = 60;
const G = 9.80665;
const START_NS = 1_700_000_000_000_000_000n;
const DEG = Math.PI / 180;

const number = { type: "number" };
const object = (properties) => ({ type: "object", properties });
const vector3 = object({ x: number, y: number, z: number });
const header = object({
  stamp: object({ sec: { type: "integer" }, nsec: { type: "integer" } }),
  frame_id: { type: "string" },
});
const imuSchema = object({
  header,
  orientation: object({ x: number, y: number, z: number, w: number }),
  angular_velocity: vector3,
  linear_acceleration: vector3,
});
const hudSchema = object({
  header,
  airspeed: number,
  groundspeed: number,
  heading: number,
  throttle: number,
  altitude: number,
  climb: number,
});

const chunks = [];
let position = 0n;
const writer = new McapWriter({
  writable: {
    position: () => position,
    write: async (buffer) => {
      chunks.push(Buffer.from(buffer));
      position += BigInt(buffer.byteLength);
    },
  },
});
await writer.start({ profile: "", library: "foxglove-flight-instruments" });

async function addChannel(topic, name, schema) {
  const data = new TextEncoder().encode(JSON.stringify(schema));
  const schemaId = await writer.registerSchema({ name, encoding: "jsonschema", data });
  return await writer.registerChannel({
    topic,
    schemaId,
    messageEncoding: "json",
    metadata: new Map(),
  });
}
const imuChannel = await addChannel("/mavros/imu/data", "sensor_msgs/msg/Imu", imuSchema);
const hudChannel = await addChannel("/mavros/vfr_hud", "mavros_msgs/msg/VfrHud", hudSchema);

/** ZYX Euler angles in radians to a quaternion. */
function quaternion(roll, pitch, yaw) {
  const [cr, sr] = [Math.cos(roll / 2), Math.sin(roll / 2)];
  const [cp, sp] = [Math.cos(pitch / 2), Math.sin(pitch / 2)];
  const [cy, sy] = [Math.cos(yaw / 2), Math.sin(yaw / 2)];
  return {
    w: cr * cp * cy + sr * sp * sy,
    x: sr * cp * cy - cr * sp * sy,
    y: cr * sp * cy + sr * cp * sy,
    z: cr * cp * sy - sr * sp * cy,
  };
}

let heading = 60;
let altitude = 400;
for (let i = 0; i < DURATION * RATE; i++) {
  const t = i / RATE;
  // Coordinated turns: bank sets the turn rate, pitch sets the climb rate.
  const roll = 25 * Math.sin((2 * Math.PI * t) / 30);
  const pitch = 8 * Math.sin((2 * Math.PI * t) / 20);
  const airspeed = 45 - 6 * Math.sin((2 * Math.PI * t) / 20);
  const turnRate = (G * Math.tan(roll * DEG)) / airspeed;
  const climb = airspeed * Math.sin(pitch * DEG);
  heading = (heading + turnRate / DEG / RATE + 360) % 360;
  altitude += climb / RATE;

  const logTime = START_NS + BigInt(Math.round(t * 1e9));
  const stamp = { sec: Number(logTime / 1_000_000_000n), nsec: Number(logTime % 1_000_000_000n) };
  const send = async (channelId, message) => {
    const data = new TextEncoder().encode(JSON.stringify(message));
    await writer.addMessage({ channelId, sequence: i, logTime, publishTime: logTime, data });
  };
  await send(imuChannel, {
    header: { stamp, frame_id: "base_link" },
    // ROS conventions: FLU body, ENU world, so pitch is + down and yaw counts from east.
    orientation: quaternion(roll * DEG, -pitch * DEG, (90 - heading) * DEG),
    angular_velocity: { x: 0, y: 0, z: -turnRate },
    linear_acceleration: { x: 0, y: 0.6 * Math.sin(t), z: G / Math.cos(roll * DEG) },
  });
  await send(hudChannel, {
    header: { stamp, frame_id: "" },
    airspeed,
    groundspeed: airspeed,
    heading: Math.round(heading) % 360,
    throttle: 0.6,
    altitude,
    climb,
  });
}
await writer.end();

const outFile = path.resolve(import.meta.dirname, "../examples/sample-flight.mcap");
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, Buffer.concat(chunks));
console.log(`${outFile}: ${(Number(position) / 1024).toFixed(0)} KiB`);
