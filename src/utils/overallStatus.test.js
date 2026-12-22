import test from 'node:test';
import assert from 'node:assert/strict';
import { getOverallSystemStatus, getGasStatus } from './formatters.js';

const normal = { mq2: { rawAdc: 0 }, mpu6050: { accel: { x: 0, y: 0, z: 1 } } };
const summary = (packet, extra) => getOverallSystemStatus({
  deviceStatus: { status: 'Device Online' },
  gasStatus: getGasStatus(packet.mq2?.rawAdc),
  thresholds: { gasWarning: 800, gasCritical: 1000 },
  packet,
  ...extra,
});

test('SOS and reported falls outrank other readings', () => {
  assert.match(summary({ ...normal, status: 'FALL' }).label, /Fall/);
  assert.match(summary({ fallDetected: true, gasLevel: 2 }).label, /Fall/);
  assert.match(summary({ status: 'SOS', fallDetected: true }).label, /SOS/);
  assert.match(summary({ sosActive: true }).label, /SOS/);
});

test('summary uses the shared helmet decision and both raw sensors', () => {
  assert.equal(summary({ status: 'DANGER' }).level, 'critical');
  assert.equal(summary({ ...normal, gasLevel: 1 }).level, 'warning');
  assert.equal(summary({ ...normal, mq4: { rawAdc: 1000 } }).level, 'critical');
  assert.equal(summary({ ...normal, mq2: { rawAdc: 1000 }, gasLevel: 0 }).status, 'Check readings');
});

test('partial samples cannot give an all clear or obscure a connection or impact warning', () => {
  assert.equal(summary(normal).level, 'normal');
  assert.equal(summary({ ...normal, mq2: null }).status, 'Partial data');
  assert.equal(summary({ ...normal, mpu6050: { accel: { x: 0 } } }).status, 'Partial data');
  assert.equal(summary({}, { deviceStatus: { status: 'Device Offline' } }).status, 'Device Offline');
  assert.equal(summary({}, { motionStatus: { level: 'critical' } }).level, 'critical');
  assert.equal(getOverallSystemStatus({ gasStatus: { level: 'warning' } }).level, 'warning');
});
