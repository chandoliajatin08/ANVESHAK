// Each serial connection gets its own buffer. Temperature ends the frame.
import { reading } from '../shared/readings.js';

export function legacyParser() {
  let frame = {};
  return function receive(line) {
    const mq = line.match(/MQ2\s*(?:ADC)?:?\s*(\d+)(?=\s|$)/i);
    if (mq) frame.rawAdc = reading(mq[1]);
    const accel = line.match(/Accel\(g\):\s*X=([-\d.]+)\s+Y=([-\d.]+)\s+Z=([-\d.]+)/i);
    const gyro = line.match(/Gyro\(deg\/s\):\s*X=([-\d.]+)\s+Y=([-\d.]+)\s+Z=([-\d.]+)/i);
    if (accel) frame.accel = axes(accel);
    if (gyro) frame.gyro = axes(gyro);
    // The label ends a frame even if the temperature field is damaged.
    const end = line.match(/\b(?:MPU\s*)?Temperature:\s*(.*)$/i);
    if (!end) return null;
    const { rawAdc = null, accel: a = axes(), gyro: g = axes() } = frame;
    frame = {};
    const value = end[1].match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*(?:°?C)?\s*$/i);
    const tempC = reading(value?.[1]);
    if ([rawAdc, a.x, a.y, a.z, g.x, g.y, g.z, tempC].every(v => v === null)) return null;
    return {
      mq2: { rawAdc },
      mpu6050: { accel: a, gyro: g, tempC },
      alarmActive: rawAdc !== null && rawAdc >= 1000,
    };
  };
}

function axes(match = []) {
  return { x: reading(match[1]), y: reading(match[2]), z: reading(match[3]) };
}
