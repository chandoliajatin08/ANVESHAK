import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from './ai-engine.js';

beforeEach((t) => {
  resetAiState();
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
});

const raw = (value) => ({ mq2: { rawAdc: value } });
const mq2 = (ppm) => ({ mq2: { ppm } });
const mq4 = (ppm) => ({ mq4: { ppm } });

function feedBaseline(t, reading) {
  for (let i = 0; i < 20; i++) {
    analysePacket({ device: 'A', ...reading });
    t.mock.timers.tick(1000);
  }
}

for (const [label, from, to] of [
  ['raw ADC to MQ-2 ppm', raw(100), mq2(600)],
  ['MQ-2 ppm to MQ-4 ppm', mq2(100), mq4(900)],
  ['MQ-4 ppm to raw ADC', mq4(100), raw(700)],
]) {
  test(`${label} starts a separate trend without a false spike`, (t) => {
    feedBaseline(t, from);
    const result = analysePacket({ device: 'A', ...to });
    const fresh = analysePacket({ device: 'B', ...to });
    assert.deepEqual(result.gas, fresh.gas);
    assert.equal(result.riskScore, fresh.riskScore);
    assert.equal(result.gas.samples, 1);
    assert.equal(result.gas.trend, 'learning');
    assert.equal(result.gas.spike, false);
    assert.equal(result.gas.timeToDangerSec, null);
  });
}

test('a brief fallback preserves the original baseline and genuine spikes', (t) => {
  feedBaseline(t, mq4(100));
  analysePacket({ device: 'A', ...raw(900) });
  t.mock.timers.tick(1000);
  const { gas } = analysePacket({ device: 'A', ...mq4(400) });
  assert.equal(gas.samples, 21);
  assert.equal(gas.spike, true);
  assert.equal(gas.zScore, 6);
});

test('returning to a metric after the window expires starts learning again', (t) => {
  feedBaseline(t, mq2(100));
  analysePacket({ device: 'A', ...mq4(200) });
  t.mock.timers.tick(60000);
  const { gas } = analysePacket({ device: 'A', ...mq2(600) });
  assert.equal(gas.samples, 1);
  assert.equal(gas.trend, 'learning');
  assert.equal(gas.spike, false);
});

test('raw source changes do not invent an MQ-4 spike from MQ-2 history', t => {
  feedBaseline(t, raw(400));
  const first = analysePacket({ device: 'A', ...raw(400), mq4: { rawAdc: 900 } });
  assert.equal(first.gas.samples, 1);
  assert.equal(first.gas.value, 900);
  assert.equal(first.gas.timeToDangerSec, null);
  assert.equal(first.gas.spike, false);
  t.mock.timers.tick(1000);
  const next = analysePacket({ device: 'A', ...raw(850), mq4: { rawAdc: 100 } });
  assert.equal(next.gas.samples, 21);
  assert.equal(next.gas.spike, true);
});
