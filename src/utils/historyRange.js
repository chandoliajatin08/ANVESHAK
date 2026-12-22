const hours = { '1h': 1, '6h': 6, '24h': 24, '7d': 168 };

// datetime-local displays wall time without an offset. Keep the actual
// instants separately so rounding to minutes never shifts a preset.
function localMinute(ms) {
  const offset = new Date(ms).getTimezoneOffset() * 60_000;
  return new Date(ms - offset).toISOString().slice(0, 16);
}

export function presetRange(preset, endMs = Date.now()) {
  const startMs = endMs - hours[preset] * 3_600_000;
  return { preset, startMs, endMs, startDate: localMinute(startMs), endDate: localMinute(endMs) };
}

export function customRange(startDate, endDate) {
  return {
    preset: 'custom',
    startDate,
    endDate,
    startMs: new Date(startDate).getTime(),
    // Include every sample in the minute selected by the user.
    endMs: new Date(endDate).getTime() + 59_999,
  };
}

export function inRange(timestamp, range) {
  const ms = new Date(timestamp).getTime();
  return ms >= range.startMs && ms <= range.endMs;
}
