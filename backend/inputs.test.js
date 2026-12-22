import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reading, sensorReadings } from '../shared/readings.js';
import { analysePacket } from './ai-engine.js';
import { legacyParser } from './legacy-frame.js';

test('blank ppm leaves the raw reading available to the engine', () => {
  const input = { mq2: { rawAdc: 950, ppm: ' ' }, mpu6050: { accel: { x: 0, y: '', z: 1 } } };
  const r = sensorReadings(input);
  assert.equal(r.ppm, null);
  assert.deepEqual([r.ax, r.ay, r.az], [0, null, 1]);
  const { gas } = analysePacket({ device: 'JSON', mq2: r });
  assert.equal(gas.value, 950);
  assert.equal(gas.unit, 'ADC');
});

test('non-numbers stay unavailable and numeric aliases preserve zero', () => {
  for (const v of [null, undefined, '', '  ', Infinity, 'NaN', false, true, [], [2], {}]) {
    assert.equal(reading(v), null);
  }
  const r = sensorReadings({ gas_adc: '0', accelX: '-0.5', mq2: { rawAdc: '', ppm: -1 }, mq4: { ppm: '0' } });
  assert.deepEqual([r.rawAdc, r.voltage, r.ax, r.ppm, r.mq4Ppm], [0, 0, -0.5, null, 0]);
});

test('each temperature terminator consumes one legacy frame', () => {
  const parse = legacyParser();
  parse('MQ2 ADC: 942');
  parse('Accel(g): X=0 Y=0 Z=1');
  parse('Gyro(deg/s): X=-5.1 Y=1.4 Z=1.1');
  const first = parse('MPU Temperature: 25 C');
  assert.equal(first.mq2.rawAdc, 942);
  assert.equal(first.mpu6050.accel.z, 1);
  assert.equal(first.mpu6050.gyro.x, -5.1);
  const second = parse('Temperature: 26');
  assert.equal(second.mq2.rawAdc, null);
  assert.equal(second.mpu6050.accel.z, null);
  assert.equal(second.mpu6050.gyro.x, null);
  assert.equal(second.mpu6050.tempC, 26);
});

test('connections have independent buffers and preserve real zeros', () => {
  const first = legacyParser();
  first('MQ2 ADC: 0');
  assert.equal(legacyParser()('Temperature: 25').mq2.rawAdc, null);
  assert.equal(first('Temperature: 0').mq2.rawAdc, 0);
});
