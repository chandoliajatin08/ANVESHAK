// JSON producers may send decimal strings. Do not turn blanks, booleans or
// arrays into zero, which is a valid sensor reading.
export function reading(...values) {
  for (const value of values) {
    if (typeof value !== 'number' && (typeof value !== 'string' || !value.trim())) continue;
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function calibrated(value) {
  const n = reading(value);
  return n !== null && n >= 0 ? n : null;
}

export function sensorReadings(p) {
  const rawAdc = reading(p.mq2?.rawAdc, p.mq2?.adc, p.gas_adc, p.gas);
  const mq4Raw = reading(p.mq4?.rawAdc);
  const mq4Ppm = calibrated(p.mq4?.ppm);
  // Explicitly disabled firmware may still send placeholder values.
  const mq4Enabled = Boolean(p.mq4?.enabled ?? (mq4Raw !== null || mq4Ppm !== null));
  return {
    rawAdc,
    voltage: reading(p.mq2?.voltage) ?? (rawAdc === null ? null : Number((rawAdc / 4095 * 3.3).toFixed(2))),
    ppm: calibrated(p.mq2?.ppm),
    mq4Enabled,
    mq4Raw: mq4Enabled ? mq4Raw : null,
    mq4Ppm: mq4Enabled ? mq4Ppm : null,
    ax: reading(p.mpu6050?.accel?.x, p.mpu?.ax, p.ax, p.accelX),
    ay: reading(p.mpu6050?.accel?.y, p.mpu?.ay, p.ay, p.accelY),
    az: reading(p.mpu6050?.accel?.z, p.mpu?.az, p.az, p.accelZ),
    gx: reading(p.mpu6050?.gyro?.x, p.mpu?.gx, p.gx, p.gyroX),
    gy: reading(p.mpu6050?.gyro?.y, p.mpu?.gy, p.gy, p.gyroY),
    gz: reading(p.mpu6050?.gyro?.z, p.mpu?.gz, p.gz, p.gyroZ),
    tempC: reading(p.mpu6050?.tempC, p.mpu?.temp, p.temperature, p.temp, p.esp32?.chipTemp),
  };
}
