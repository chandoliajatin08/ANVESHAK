import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { analysePacket, resetAiState } from './ai-engine.js';
import { parseLoraLine } from './lora-parser.js';

beforeEach(resetAiState);

const impact = { id: 7, peakG: 4, minG: 0.8, tiltDeg: 90, stillRatio: 1 };
const report = (fallEvent) => analysePacket({ device: 'TEST', fallDetected: true, fallEvent });

test('a complete LoRa repeat can supply a missing free-fall minimum', () => {
  const frame = (seq, minG) => parseLoraLine(
    `[ANVESHAK_LORA]ANV,TEST,${seq},FALL,0,1,0,-1,0,-1,0,0,1,0,0,0,25,0,0,7,4,${minG},300,90,1|-71|8.2`
  );
  const first = analysePacket(frame(42, ''));
  assert.deepEqual(first.fall, { detected: true, confidence: null, lastImpactScore: null });
  assert.equal(first.riskScore, 30);

  const next = analysePacket(frame(43, 0.8));
  assert.equal(next.fall.confidence, 0.85);
  assert.equal(next.riskScore, first.riskScore);
  assert.equal(analysePacket(frame(44, '')).fall.confidence, null);
});

test('each weighted feature needs a finite reading, even after a valid impact', () => {
  for (const field of ['peakG', 'minG', 'tiltDeg', 'stillRatio']) {
    for (const value of [null, undefined, ' ', false, [], 'bad', Infinity]) {
      assert.equal(report(impact).fall.confidence, 0.85);
      const { fall } = report({ ...impact, id: 8, [field]: value });
      assert.equal(fall.confidence, null, field);
      assert.equal(fall.lastImpactScore, null, field);
    }
  }
});

test('numeric strings and genuine zeros remain valid, including zero confidence', () => {
  assert.equal(report({ ...impact, minG: '0' }).fall.confidence, 1);
  const zero = report({ id: '8', peakG: '2', minG: 1, tiltDeg: 0, stillRatio: 0 });
  assert.equal(zero.fall.confidence, 0);
  assert.equal(zero.fall.lastImpactScore, 0);
});

test('a fall without an impact ID cannot borrow a previous confidence', () => {
  assert.equal(report(impact).fall.confidence, 0.85);
  assert.equal(report(null).fall.confidence, null);
  for (const id of [0, '0', null, ' ', -1, 1.5]) {
    const { fall } = report({ ...impact, id });
    assert.equal(fall.confidence, null);
    assert.equal(fall.lastImpactScore, 0.85);
  }
});

test('incomplete impact data does not suppress a fall or SOS', () => {
  const result = analysePacket({ fallDetected: true, sosActive: true, fallEvent: { id: 1 } });
  assert.equal(result.fall.detected, true);
  assert.equal(result.fall.confidence, null);
  assert.equal(result.riskScore, 100);
  assert.equal(result.riskLevel, 'CRITICAL');
});
