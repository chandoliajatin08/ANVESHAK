import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from './ai-engine.js';
import { parseLoraLine } from './lora-parser.js';

beforeEach(t => {
  resetAiState();
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
});

const still = { accel: { x: 0, y: 0, z: 1 }, gyro: { x: 0, y: 0, z: 0 } };
const sample = { device: 'TEST', mq2: { rawAdc: 0 }, mpu6050: still };
const fall = { ...sample, fallDetected: true };

test('gas-only packets cannot establish stillness or add inactivity points', t => {
  const gasOnly = { device: 'TEST', mq2: sample.mq2 };
  analysePacket(gasOnly);
  t.mock.timers.tick(121000);
  const result = analysePacket(gasOnly);
  assert.equal(result.stillSeconds, null);
  assert.equal(result.riskScore, 0);
  assert.ok(result.reasons.includes('Motion readings unavailable'));
});

test('a blank LoRa axis breaks continuity without suppressing the fall or SOS', t => {
  analysePacket(fall);
  t.mock.timers.tick(12000);
  const partial = parseLoraLine(
    '[ANVESHAK_LORA]ANV,TEST,42,FALL,0,1,0,-1,0,-1,0,0,1,0,,0,25,0,0,0,0,1,0,0,0|-71|8.2'
  );
  const result = analysePacket(partial);
  assert.equal(result.stillSeconds, null);
  assert.equal(result.fall.detected, true);
  assert.equal(result.riskScore, 30);
  assert.equal(analysePacket({ ...partial, sosActive: true }).riskScore, 100);
  assert.equal(analysePacket(fall).stillSeconds, 0);
});

test('each axis must be present and the device must be online', t => {
  for (const sensor of ['accel', 'gyro']) {
    for (const axis of ['x', 'y', 'z']) {
      const mpu6050 = { ...still, [sensor]: { ...still[sensor], [axis]: null } };
      analysePacket(sample);
      t.mock.timers.tick(1000);
      assert.equal(analysePacket({ ...sample, mpu6050 }).stillSeconds, null);
      assert.equal(analysePacket(sample).stillSeconds, 0);
    }
  }
  assert.equal(analysePacket({ ...sample, esp32: { isOnline: false } }).stillSeconds, null);
});

test('time before a fall does not earn post-fall points, but continued stillness does', t => {
  analysePacket(sample);
  t.mock.timers.tick(12000);
  assert.equal(analysePacket(fall).riskScore, 30);
  t.mock.timers.tick(10000);
  assert.equal(analysePacket(fall).riskScore, 30);
  t.mock.timers.tick(1000);
  assert.equal(analysePacket(fall).riskScore, 50);
  const moving = { ...still, gyro: { x: 0, y: 26, z: 0 } };
  assert.equal(analysePacket({ ...fall, mpu6050: moving }).stillSeconds, 0);
  analysePacket(sample);
  t.mock.timers.tick(12000);
  assert.equal(analysePacket(fall).stillSeconds, 0);
});

test('complete stationary samples still earn inactivity points and movement resets them', t => {
  for (let i = 0; i < 121; i++) {
    analysePacket(sample);
    t.mock.timers.tick(1000);
  }
  assert.equal(analysePacket(sample).riskScore, 10);
  const moving = { ...still, accel: { x: 2, y: 0, z: 0 } };
  assert.equal(analysePacket({ ...sample, mpu6050: moving }).riskScore, 0);
});

test('a gap longer than the heartbeat timeout starts a fresh observation', t => {
  analysePacket(sample);
  t.mock.timers.tick(15000);
  assert.equal(analysePacket(sample).stillSeconds, 15);
  t.mock.timers.tick(15001);
  assert.equal(analysePacket(sample).stillSeconds, 0);
});
