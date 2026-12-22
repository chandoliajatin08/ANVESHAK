import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { sensorReadings } from '../shared/readings.js';
import { analysePacket, resetAiState } from './ai-engine.js';
import { gasAlert } from '../src/utils/gasAlert.js';

beforeEach(resetAiState);

function normalize(input) {
  const { rawAdc, ppm, mq4Enabled, mq4Raw, mq4Ppm } = sensorReadings(input);
  return {
    mq2: { rawAdc, ppm },
    mq4: { enabled: mq4Enabled, rawAdc: mq4Raw, ppm: mq4Ppm },
  };
}

test('a disabled MQ-4 cannot mask a valid MQ-2 reading with zero ppm', () => {
  const packet = normalize({ mq2: { rawAdc: 940 }, mq4: { enabled: false, rawAdc: 0, ppm: 0 } });
  const { gas } = analysePacket(packet);
  assert.equal(gas.unit, 'ADC');
  assert.equal(gas.value, 940);
  assert.equal(packet.mq4.enabled, false);
});

test('a disabled sensor contributes neither raw fallback alerts nor trend samples', () => {
  const packet = normalize({ mq4: { enabled: false, rawAdc: 1200, ppm: -1 } });
  assert.equal(gasAlert(packet, { gasWarning: 800, gasCritical: 1000 }), null);
  assert.equal(analysePacket(packet).gas, null);
  const next = normalize({ mq4: { enabled: true, rawAdc: 0 } });
  assert.equal(analysePacket(next).gas.samples, 1);
  assert.equal(next.mq4.rawAdc, 0);
});

test('ppm-only senders without an enabled flag survive server and dashboard normalization', () => {
  const once = normalize({ mq4: { ppm: '0' } });
  assert.deepEqual(once.mq4, { enabled: true, rawAdc: null, ppm: 0 });
  assert.deepEqual(normalize(once), once);
  assert.equal(normalize({}).mq4.enabled, false);
  assert.equal(normalize({ mq4: { enabled: true } }).mq4.enabled, true);
});
