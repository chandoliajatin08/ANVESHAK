import test from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from './ai-engine.js';

function spike(t, rawAdc) {
  resetAiState();
  t.mock.timers.enable({ apis: ['Date'], now: 1700000000000 });
  for (let i = 0; i < 20; i++) {
    analysePacket({ device: 'TEST', mq2: { rawAdc: 400 } });
    t.mock.timers.tick(1000);
  }
  return analysePacket({ device: 'TEST', mq2: { rawAdc } });
}

for (const [adc, score, extra] of [[900, 51, 0], [620, 40, 5], [500, 30, 5], [1100, 45, 5]]) {
  test(`the spike explanation matches the points awarded at ${adc} ADC`, t => {
    const { gas, reasons, riskScore } = spike(t, adc);
    assert.equal(gas.spike, true);
    assert.equal(riskScore, score);
    const reason = reasons.find(text => text.includes('spike'));
    assert.ok(reason);
    assert.equal(reason.includes('(+5)'), extra === 5);
    const points = reasons.map(text => Number(text.match(/\(\+(\d+)\)/)?.[1] ?? 0));
    assert.equal(points.reduce((sum, value) => sum + value, 0), riskScore);
  });
}
