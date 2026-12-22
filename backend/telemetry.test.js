import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from './ai-engine.js';
import { parseLoraLine } from './lora-parser.js';

beforeEach(resetAiState);

const sample = '[ANVESHAK_LORA]ANV,TEST,42,SOS,1,0,850,-1,410,-1,0,0,1,1,0,2,39.5,1,1,0,0,1,0,0,0|-71|8.2';
const packet = (rawAdc, device = 'A') => ({ device, mq2: { rawAdc } });

test('gateway sample preserves radio metadata and alarm context', () => {
  const p = parseLoraLine(sample);
  assert.equal(p.seq, 42);
  assert.equal(p.lora.rssi, -71);
  assert.equal(p.lora.snr, 8.2);
  assert.equal(p.fallDetected, false);
  assert.equal(p.mq4.ppm, null);
  const result = analysePacket(p);
  assert.equal(result.riskScore, 100);
  assert.equal(result.riskLevel, 'CRITICAL');
});

test('ignore startup noise and incomplete frames', () => {
  for (const value of [null, undefined, '[GATEWAY] Ready', sample.slice(0, 42)]) {
    assert.equal(parseLoraLine(value), null);
  }
});

test('empty ppm cannot mask raw ADC, including when SOS is active', () => {
  const p = parseLoraLine(sample.replace('850,-1,410,-1', '850,,410,  '));
  assert.equal(p.mq4.ppm, null);
  assert.equal(p.mq2.ppm, null);
  assert.equal(analysePacket(p).gas.value, 850);
});

test('actual zero is distinct from a missing reading', () => {
  const p = parseLoraLine(sample.replace('850,-1,410,-1', '0,0,,0'));
  assert.equal(p.mq4.rawAdc, null);
  assert.equal(p.mq4.ppm, 0);
  assert.equal(analysePacket(p).gas.unit, 'ppm');
});

test('absent gas data does not produce an all-normal explanation', () => {
  const result = analysePacket({ device: 'A' });
  assert.equal(result.gas, null);
  assert.ok(result.reasons.includes('Gas readings unavailable'));
});

test('fall and SOS survive missing gas data', () => {
  const result = analysePacket({ device: 'A', fallDetected: true, sosActive: true });
  assert.equal(result.fall.detected, true);
  assert.equal(result.riskScore, 100);
});

test('history stays isolated across helmets and clears on reset', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  let result;
  for (let i = 0; i <= 60; i++) {
    result = analysePacket(packet(500 + 4 * i));
    t.mock.timers.tick(1000);
  }
  assert.equal(result.gas.slopePerMin, 240);
  assert.equal(result.gas.trend, 'rising');
  assert.equal(analysePacket(packet(740, 'B')).gas.trend, 'learning');
  resetAiState();
  assert.equal(analysePacket(packet(740)).gas.trend, 'learning');
});

test('a sudden jump after a stable baseline sets the spike flag', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  for (let i = 0; i < 30; i++) {
    analysePacket(packet(400 + i % 3));
    t.mock.timers.tick(1000);
  }
  assert.equal(analysePacket(packet(900)).gas.spike, true);
});

test('simulated gas samples cannot create a spike on the first live packet', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  for (let i = 0; i < 20; i++) {
    analysePacket({ ...packet(400), isSimulated: true });
    t.mock.timers.tick(1000);
  }

  const live = analysePacket({ ...packet(900), isSimulated: false });
  assert.deepEqual(live, analysePacket(packet(900, 'B')));
  assert.equal(live.gas.samples, 1);
  assert.equal(live.gas.spike, false);
  assert.equal(live.gas.timeToDangerSec, null);

  const simulated = analysePacket({ ...packet(900), isSimulated: true });
  assert.equal(simulated.gas.samples, 21);
  assert.equal(simulated.gas.spike, true);
});

test('simulated movement and impacts leave live stillness and impact history intact', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  const stationary = {
    ...packet(400),
    mpu6050: { accel: { x: 0, y: 0, z: 1 }, gyro: { x: 0, y: 0, z: 0 } },
  };
  analysePacket(stationary);
  t.mock.timers.tick(12000);
  const simulated = analysePacket({
    ...packet(400),
    isSimulated: true,
    mpu6050: { ...stationary.mpu6050, accel: { x: 2, y: 0, z: 0 } },
    fallEvent: { id: 1, peakG: 4, minG: 0, tiltDeg: 90, stillRatio: 1 },
  });
  assert.equal(simulated.fall.lastImpactScore, 1);
  const live = analysePacket({ ...stationary, isSimulated: false });
  assert.equal(live.stillSeconds, 12);
  assert.equal(live.fall.lastImpactScore, null);
});

test('reset clears both live and simulated histories for the same device', () => {
  const simulated = { ...packet(400), isSimulated: true };
  analysePacket(packet(400));
  analysePacket(simulated);
  resetAiState();
  assert.equal(analysePacket(simulated).gas.samples, 1);
  assert.equal(analysePacket(packet(400)).gas.samples, 1);
});
