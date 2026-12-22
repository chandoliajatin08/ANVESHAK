import test from 'node:test';
import assert from 'node:assert/strict';
import { customRange, inRange, presetRange } from './historyRange.js';

function setZone(t, zone) {
  const original = process.env.TZ;
  t.after(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });
  process.env.TZ = zone;
}

test('India inputs display local time and preserve seconds at both boundaries', t => {
  setZone(t, 'Asia/Kolkata');
  const end = Date.parse('2026-12-22T10:00:42.500Z');
  const range = presetRange('1h', end);
  assert.equal(range.startDate, '2026-12-22T14:30');
  assert.equal(range.endDate, '2026-12-22T15:30');
  assert.equal(inRange(end - 3600001, range), false);
  assert.equal(inRange(end - 3600000, range), true);
  assert.equal(inRange(end, range), true);
  assert.equal(inRange(end + 1, range), false);
});

test('preset durations stay exact across a daylight saving transition', t => {
  setZone(t, 'America/Los_Angeles');
  const end = Date.parse('2026-03-08T10:30:00Z');
  for (const [preset, hours] of [['1h', 1], ['6h', 6], ['24h', 24], ['7d', 168]]) {
    const range = presetRange(preset, end);
    assert.equal(range.endMs - range.startMs, hours * 3600000);
  }
  const range = presetRange('1h', end);
  assert.equal(range.startDate, '2026-03-08T01:30');
  assert.equal(range.endDate, '2026-03-08T03:30');
});

test('a custom range includes the final local minute and excludes invalid dates', t => {
  setZone(t, 'Asia/Kolkata');
  const range = customRange('2026-12-22T15:28', '2026-12-22T15:28');
  assert.equal(inRange('2026-12-22T09:58:59.999Z', range), true);
  assert.equal(inRange('2026-12-22T09:59:00Z', range), false);
  assert.equal(inRange('invalid', range), false);
  assert.equal(inRange(Date.now(), customRange('', '')), false);
});
