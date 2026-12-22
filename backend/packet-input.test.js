import test from 'node:test';
import assert from 'node:assert/strict';
import { isPacket, parseSerialJson } from './packet-input.js';

test('bare serial JSON preserves legitimate zero readings and sensor aliases', () => {
  for (const packet of [
    { gas_adc: 0 }, { gas: 0 }, { mq4: { rawAdc: 810 } }, { mpu: { ax: 0 } },
    { ax: 0, ay: 0, az: 1 }, { gyroX: -5 }, { temperature: 0 },
    { mq2: { rawAdc: 400 } }, { mpu6050: { tempC: 23 } },
  ]) {
    assert.deepEqual(parseSerialJson(JSON.stringify(packet)), packet);
  }
});

test('a standalone fall or SOS update is valid even when clearing an alert', () => {
  for (const key of ['sosActive', 'fallDetected']) {
    for (const flag of [true, false]) {
      const packet = { device: 'TEST', [key]: flag };
      assert.deepEqual(parseSerialJson(JSON.stringify(packet)), packet);
    }
  }
});

test('bare debug output is ignored but explicitly tagged heartbeats still work', () => {
  for (const line of ['booting', '{}', '{"status":"ready"}', '{"log":"start"}', '{bad}', '[ANVESHAK_DATA]{bad}']) {
    assert.equal(parseSerialJson(line), null);
  }
  assert.deepEqual(parseSerialJson('[ANVESHAK_DATA] {"device":"TEST"}'), { device: 'TEST' });
});

test('empty objects, arrays and scalars cannot replace the latest report', () => {
  for (const item of [null, {}, [], [{ sosActive: true }], 'ready', 1, false]) {
    assert.equal(isPacket(item), false);
    assert.equal(parseSerialJson('[ANVESHAK_DATA]' + JSON.stringify(item)), null);
  }
  assert.equal(isPacket({ esp32: { isOnline: false } }), true);
});
