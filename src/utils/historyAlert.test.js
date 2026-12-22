import test from 'node:test';
import assert from 'node:assert/strict';
import { historyAlert } from './historyAlert.js';
import { createHistoryCsvUrl } from './historyCsv.js';

test('history uses reported helmet decisions without reclassifying sensor readings', () => {
  for (const [status, type] of [
    ['FALL', 'FALL_DETECTED'], ['SOS', 'SOS_TRIGGER'],
    ['DANGER', 'GAS_CRITICAL'], ['WARNING', 'GAS_WARNING'],
  ]) {
    assert.equal(historyAlert({ status }).type, type);
  }
  assert.equal(historyAlert({ status: 'NORMAL', gasAdc: 1500 }), null);
  assert.equal(historyAlert({}), null);
});

test('a stored alert retains priority and repeated flags do not duplicate the same event', () => {
  const alert = { type: 'CUSTOM', message: 'Exact text, zone #4' };
  assert.equal(historyAlert({ alert, status: 'FALL' }), alert);
  assert.equal(historyAlert({ status: 'FALL', fallDetected: true }).type, 'FALL_DETECTED');
  assert.equal(historyAlert({ fallDetected: true }).type, 'FALL_DETECTED');
});

test('one CSV record preserves simultaneous SOS and fall decisions', async () => {
  const alert = historyAlert({ status: 'SOS', sosActive: true, fallDetected: true });
  assert.equal(alert.type, 'SOS_TRIGGER + FALL_DETECTED');
  const url = createHistoryCsvUrl([{ timestamp: '10:00', alert }]);
  try {
    const csv = await (await fetch(url)).text();
    assert.equal(csv.split('\n').length, 2);
    assert.ok(csv.endsWith('Physical Emergency SOS engaged | Fall detected by helmet'));
  } finally {
    URL.revokeObjectURL(url);
  }
});
