import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateGForce, getMotionStatus } from './formatters.js';

test('incomplete acceleration never produces a stable or impact classification', () => {
  for (const missing of [null, undefined, NaN, Infinity, false, '']) {
    for (const axes of [[missing, 0, 1], [3, missing, 0], [0, 1, missing]]) {
      const magnitude = calculateGForce(...axes);
      assert.equal(magnitude, null);
      assert.equal(getMotionStatus(magnitude).level, 'offline');
    }
  }
});

test('a measured zero on Z does not add one g to the vector', () => {
  assert.equal(calculateGForce(0, 0, 0), 0);
  assert.equal(calculateGForce(2.4, 0, 0), 2.4);
  assert.equal(calculateGForce(-3, 4, 0), 5);
  assert.equal(getMotionStatus(calculateGForce(2.4, 0, 0)).level, 'warning');
  assert.equal(getMotionStatus(calculateGForce(2.5, 0, 0)).level, 'critical');
});
