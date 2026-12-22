const header = 'Timestamp,MQ2_ADC,MQ2_PPM,Accel_X,Accel_Y,Accel_Z,G_Force,Gyro_X,Gyro_Y,Gyro_Z,Temp_C,Alert_Event';

function csvField(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// The caller revokes the URL after starting the download.
export function createHistoryCsvUrl(logs) {
  const lines = [header];
  for (const { timestamp, mq2, mpu6050, alert } of logs) {
    const { accel, gyro, gForce, tempC } = mpu6050 ?? {};
    lines.push([
      timestamp,
      mq2?.rawAdc,
      mq2?.ppm,
      accel?.x,
      accel?.y,
      accel?.z,
      gForce,
      gyro?.x,
      gyro?.y,
      gyro?.z,
      tempC,
      alert ? alert.message || alert.type || 'ALERT' : 'NONE',
    ].map(csvField).join(','));
  }

  const file = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  return URL.createObjectURL(file);
}
