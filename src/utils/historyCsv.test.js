import test from 'node:test';
import assert from 'node:assert/strict';
import { createHistoryCsvUrl } from './historyCsv.js';

const header = 'Timestamp,MQ2_ADC,MQ2_PPM,Accel_X,Accel_Y,Accel_Z,G_Force,Gyro_X,Gyro_Y,Gyro_Z,Temp_C,Alert_Event';

// Read the download URL itself so a fragment cannot silently truncate the file.
async function readCsv(logs) {
  const url = createHistoryCsvUrl(logs);
  try {
    const response = await fetch(url);
    assert.match(response.headers.get('content-type'), /^text\/csv/i);
    return await response.text();
  } finally {
    URL.revokeObjectURL(url);
  }
}

test('a hash in an alert preserves the rest of the message and subsequent rows', async () => {
  const csv = await readCsv([
    { timestamp: '10:00', alert: { message: 'Zone #3' } },
    { timestamp: '10:01', alert: { message: 'Physical Emergency SOS engaged' } },
  ]);
  assert.equal(csv, [
    header,
    '10:00,,,,,,,,,,,Zone #3',
    '10:01,,,,,,,,,,,Physical Emergency SOS engaged',
  ].join('\n'));
});

test('CSV quotes timestamps and multiline alerts without changing their text', async () => {
  const csv = await readCsv([{
    timestamp: 'Tue, 22 Dec 2026 15:00:00 GMT',
    alert: { message: 'Station "A", level 2\r\nΔ 20°C' },
  }]);
  assert.equal(csv, header + '\n"Tue, 22 Dec 2026 15:00:00 GMT",,,,,,,,,,,"Station ""A"", level 2\r\nΔ 20°C"');
});

test('keeps sensor order, zeroes and signed values while leaving missing fields empty', async () => {
  const csv = await readCsv([{
    timestamp: '10:02',
    mq2: { rawAdc: 0, ppm: null },
    mpu6050: {
      accel: { x: -1, y: 0, z: 0.5 },
      gForce: 1.12,
      gyro: { x: 3, z: -2 },
      tempC: 0,
    },
  }]);
  assert.equal(csv, header + '\n10:02,0,,-1,0,0.5,1.12,3,,-2,0,NONE');
});

test('preserves the header for empty exports and the fallback alert labels', async () => {
  assert.equal(await readCsv([]), header);
  const csv = await readCsv([
    { timestamp: '10:03', alert: { type: 'SOS_TRIGGER' } },
    { timestamp: '10:04', alert: {} },
  ]);
  assert.equal(csv, header + '\n10:03,,,,,,,,,,,SOS_TRIGGER\n10:04,,,,,,,,,,,ALERT');
});
