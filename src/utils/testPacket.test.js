import test from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from '../../backend/ai-engine.js';
import { asTestPacket } from './testPacket.js';

test('verification overrides origin flags without changing the input readings', () => {
  const custom = { device: 'TEST', mq2: { rawAdc: 0 }, isSimulated: false, source: 'http' };
  assert.deepEqual(asTestPacket(custom), {
    device: 'TEST', mq2: { rawAdc: 0 }, isSimulated: true, isTestPacket: true, source: 'test-packet',
  });
  assert.equal(custom.isSimulated, false);
  assert.equal(custom.source, 'http');
});

test('dashboard verification cannot populate the first live gas history', () => {
  resetAiState();
  const sample = { device: 'TEST', mq2: { rawAdc: 680 } };
  analysePacket(asTestPacket(sample));
  assert.equal(analysePacket(asTestPacket(sample)).gas.samples, 2);
  assert.equal(analysePacket(sample).gas.samples, 1);
});
