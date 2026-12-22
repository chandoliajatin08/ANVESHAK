import test from 'node:test';
import assert from 'node:assert/strict';
import { packetDelivery } from './packetDelivery.js';

const now = Date.parse('2026-12-22T10:00:42Z');
const sample = { device: 'TEST', seq: 42, heartbeat: now - 1000, isSimulated: false };

test('the first cached packet can show offline status without creating a fresh alert', () => {
  const stale = { ...sample, heartbeat: now - 15001 };
  assert.equal(packetDelivery(null, stale, now), 'snapshot');
  assert.equal(packetDelivery(stale, sample, now), 'live');
  assert.equal(packetDelivery(null, { ...sample, heartbeat: now - 15000 }, now), 'live');
  assert.equal(packetDelivery(null, { ...sample, esp32: { isOnline: false } }, now), 'snapshot');
});

test('duplicate delivery and a late poll cannot replay or replace a newer reading', () => {
  assert.equal(packetDelivery(sample, { ...sample }, now), 'ignore');
  assert.equal(packetDelivery(sample, { ...sample, heartbeat: now - 2000 }, now), 'ignore');
  assert.equal(packetDelivery(sample, { ...sample, heartbeat: now, seq: 1 }, now), 'live');
});

test('same-millisecond changes, other devices and separate test traffic get through', () => {
  for (const change of [{ sosActive: true }, { seq: 43 }, { device: 'B' }, { isSimulated: true }]) {
    assert.equal(packetDelivery(sample, { ...sample, ...change }, now), 'live');
  }
});

test('unmarked time and a future clock cannot permanently block new packets', () => {
  const noTime = { device: 'TEST' };
  assert.equal(packetDelivery(noTime, noTime, now), 'live');
  assert.equal(packetDelivery({ ...sample, heartbeat: now + 3600000 }, sample, now), 'live');
});
