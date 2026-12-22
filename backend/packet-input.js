import { sensorReadings } from '../shared/readings.js';

const PREFIX = '[ANVESHAK_DATA]';

export function isPacket(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length > 0;
}

// Untagged JSON shares the serial port with debug output. Accept sensor data
// and explicit alert updates, including a zero reading or a cleared flag.
export function parseSerialJson(line) {
  const tagged = line.startsWith(PREFIX);
  let packet;
  try {
    packet = JSON.parse(tagged ? line.slice(PREFIX.length) : line);
  } catch {
    return null;
  }
  if (!isPacket(packet)) return null;
  if (tagged || packet.mq2 || packet.mq4 || packet.mpu6050) return packet;
  if (typeof packet.sosActive === 'boolean' || typeof packet.fallDetected === 'boolean') return packet;
  return Object.values(sensorReadings(packet)).some(Number.isFinite) ? packet : null;
}
