import test from 'node:test';
import assert from 'node:assert/strict';
import { gasAlert } from './gasAlert.js';

const check = p => gasAlert(p, { gasWarning: 800, gasCritical: 1000 });

test('either sensor can trigger the raw fallback when the other is absent', () => {
  for (const name of ['mq2', 'mq4']) {
    assert.equal(check({ [name]: { rawAdc: 800 } }), 'warning');
    assert.equal(check({ [name]: { rawAdc: 1050 } }), 'critical');
  }
  assert.equal(check({ mq2: { rawAdc: null }, mq4: { rawAdc: 1050 } }), 'critical');
  assert.equal(check({}), null);
});

test('firmware gas decisions retain priority', () => {
  assert.equal(check({ gasLevel: 0, mq4: { rawAdc: 1050 } }), null);
  assert.equal(check({ status: 'DANGER' }), 'critical');
  assert.equal(check({ gasLevel: 1 }), 'warning');
});
