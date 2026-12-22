// Each serial connection gets its own buffer. Temperature ends the frame.
import { reading } from '../shared/readings.js';

export function legacyParser() {
  let frame = {};
  return function receive(line) {
    const mq = line.match(/MQ2\s*(?:ADC)?:?\s*(\d+)/i);
    if (mq) frame.rawAdc = reading(mq[1]);
    const accel = line.match(/Accel\(g\):\s*X=([-\d.]+)\s+Y=([-\d.]+)\s+Z=([-\d.]+)/i);
    const gyro = line.match(/Gyro\(deg\/s\):\s*X=([-\d.]+)\s+Y=([-\d.]+)\s+Z=([-\d.]+)/i);
    if (accel) frame.accel = axes(accel);
    if (gyro) frame.gyro = axes(gyro);
    const end = line.match(/(?:MPU\s*)?Temperature:\s*([-\d.]+)/i);
    if (!end) return null;
    const { rawAdc = null, accel: a = axes(), gyro: g = axes() } = frame;
    frame = {};
    return {
      mq2: { rawAdc },
      mpu6050: { accel: a, gyro: g, tempC: reading(end[1]) },
      alarmActive: rawAdc !== null && rawAdc >= 1000,
    };
  };
}

function axes(match = []) {
  return { x: reading(match[1]), y: reading(match[2]), z: reading(match[3]) };
}
