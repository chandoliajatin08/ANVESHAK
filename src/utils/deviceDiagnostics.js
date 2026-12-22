const isFiniteReading = (value) =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * Describe what the latest telemetry packet actually reports.
 * This deliberately does not infer I2C/GPIO peripheral health from an online ESP32.
 */
export function getDeviceDiagnostics(latestPacket, deviceStatus) {
  const hasPacket = Boolean(latestPacket);
  const isOnline = deviceStatus?.status === 'Device Online';
  const unavailableLabel = hasPacket ? 'DEVICE NOT ONLINE' : 'WAITING FOR DATA';

  const gas = latestPacket?.mq2 ?? {};
  const accel = latestPacket?.mpu6050?.accel ?? {};
  const hasGasReading = [gas.rawAdc, gas.ppm].some(isFiniteReading);
  const hasMotionReading = [accel.x, accel.y, accel.z].every(isFiniteReading);

  return {
    device: !hasPacket ? 'WAITING FOR DATA' : isOnline ? 'DEVICE ONLINE' : 'DEVICE NOT ONLINE',
    gas: !isOnline ? unavailableLabel : hasGasReading ? 'DATA RECEIVED' : 'NO READING',
    motion: !isOnline ? unavailableLabel : hasMotionReading ? 'DATA RECEIVED' : 'NO READING',
    display: 'NOT REPORTED',
    sosButton: 'NOT REPORTED',
  };
}

export function wifiSignal(rssi, online) {
  if (!online || !isFiniteReading(rssi)) return { value: '--', quality: 'Not reported' };
  const quality = rssi >= -60 ? 'Excellent' : rssi >= -75 ? 'Good' : 'Fair / Weak';
  return { value: `${rssi} dBm`, quality };
}
