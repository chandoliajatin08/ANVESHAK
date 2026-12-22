// The local server stores helmet decisions alongside the readings. Older
// history entries may already contain a complete alert supplied by the writer.
export function historyAlert(item) {
  if (item.alert) return item.alert;
  const events = [];
  if (item.sosActive || item.status === 'SOS') {
    events.push({ type: 'SOS_TRIGGER', message: 'Physical Emergency SOS engaged' });
  }
  if (item.fallDetected || item.status === 'FALL') {
    events.push({ type: 'FALL_DETECTED', message: 'Fall detected by helmet' });
  }
  if (item.status === 'DANGER') {
    events.push({ type: 'GAS_CRITICAL', message: 'Gas danger reported by helmet' });
  } else if (item.status === 'WARNING') {
    events.push({ type: 'GAS_WARNING', message: 'Gas warning reported by helmet' });
  }
  if (!events.length) return null;
  return {
    type: events.map(event => event.type).join(' + '),
    message: events.map(event => event.message).join(' | '),
  };
}
