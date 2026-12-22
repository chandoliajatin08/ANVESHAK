import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyParser } from './legacy-frame.js';

test('a damaged temperature terminator cannot leak a gas alarm into the next frame', () => {
  for (const value of ['', 'N/A', 'NaN', 'invalid', '27broken', '-- C']) {
    const feed = legacyParser();
    feed('MQ2 ADC: 1050');
    feed('Accel(g): X=0 Y=0 Z=1');
    const partial = feed('MPU Temperature: ' + value);
    assert.equal(partial?.mpu6050.tempC, null, value);
    assert.equal(partial.alarmActive, true);
    assert.equal(partial.mpu6050.accel.z, 1);
    const next = feed('Temperature: 24.5 C');
    assert.equal(next.mq2.rawAdc, null);
    assert.equal(next.mpu6050.accel.z, null);
    assert.equal(next.alarmActive, false);
  }
});

test('invalid temperature alone cannot fabricate a heartbeat', () => {
  const feed = legacyParser();
  assert.equal(feed('MPU Temperature: N/A'), null);
  assert.equal(feed('Temperature: broken'), null);
  assert.equal(feed('Temperature: 0').mpu6050.tempC, 0);
});

test('legacy readings keep signed temperatures and reject partial numeric tokens', () => {
  const feed = legacyParser();
  feed('MQ2 ADC: 456x');
  const sample = feed('MPU Temperature: -2.25 °C');
  assert.equal(sample.mq2.rawAdc, null);
  assert.equal(sample.mpu6050.tempC, -2.25);
  assert.equal(feed('Temperature: +2.25C').mpu6050.tempC, 2.25);
});
