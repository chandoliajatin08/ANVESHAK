import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeviceDiagnostics, wifiSignal } from './deviceDiagnostics.js';

const online = { status: 'Device Online' };

test('does not claim sensor or peripheral health before the first packet', () => {
  assert.deepEqual(getDeviceDiagnostics(null, { status: 'Waiting for Data' }), {
    device: 'WAITING FOR DATA',
    gas: 'WAITING FOR DATA',
    motion: 'WAITING FOR DATA',
    display: 'NOT REPORTED',
    sosButton: 'NOT REPORTED',
  });
});

test('reports telemetry only when the device is online and readings are present', () => {
  assert.deepEqual(getDeviceDiagnostics({
    mq2: { rawAdc: 612 },
    mpu6050: { accel: { x: 0, y: 0.1, z: 0.98 } },
  }, online), {
    device: 'DEVICE ONLINE',
    gas: 'DATA RECEIVED',
    motion: 'DATA RECEIVED',
    display: 'NOT REPORTED',
    sosButton: 'NOT REPORTED',
  });
});

test('distinguishes missing sensor fields from a connected device', () => {
  assert.deepEqual(getDeviceDiagnostics({
    mq2: { rawAdc: null, ppm: null },
    mpu6050: { accel: { x: 0.1, y: null, z: 0.9 } },
  }, online), {
    device: 'DEVICE ONLINE',
    gas: 'NO READING',
    motion: 'NO READING',
    display: 'NOT REPORTED',
    sosButton: 'NOT REPORTED',
  });
});

test('accepts numeric zero as a valid sensor reading', () => {
  const result = getDeviceDiagnostics({
    mq2: { rawAdc: 0 },
    mpu6050: { accel: { x: 0, y: 0, z: 0 } },
  }, online);
  assert.equal(result.gas, 'DATA RECEIVED');
  assert.equal(result.motion, 'DATA RECEIVED');
});

test('does not present stale packet values as live sensor data while offline', () => {
  const result = getDeviceDiagnostics({
    mq2: { rawAdc: 612 },
    mpu6050: { accel: { x: 0, y: 0.1, z: 0.98 } },
  }, { status: 'Device Offline' });
  assert.equal(result.device, 'DEVICE NOT ONLINE');
  assert.equal(result.gas, 'DEVICE NOT ONLINE');
  assert.equal(result.motion, 'DEVICE NOT ONLINE');
});

test('cached Wi-Fi quality disappears offline and returns with connectivity', () => {
  assert.equal(wifiSignal(-55, true).quality, 'Excellent');
  assert.deepEqual(wifiSignal(-55, false), { value: '--', quality: 'Not reported' });
  assert.equal(wifiSignal(null, true).quality, 'Not reported');
  assert.deepEqual(wifiSignal(-70, true), { value: '-70 dBm', quality: 'Good' });
});
