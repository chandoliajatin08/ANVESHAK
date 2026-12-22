// Preserve firmware decisions. Only use raw thresholds for packets without one.
export function gasAlert(packet, thresholds) {
  const level = packet.gasLevel ?? (packet.status === 'DANGER' ? 2 : packet.status === 'WARNING' ? 1 : null);
  if (level === 2) return 'critical';
  if (level === 1) return 'warning';
  if (level !== null || packet.status) return null;
  const raw = [packet.mq2?.rawAdc, packet.mq4?.rawAdc].filter(Number.isFinite);
  if (!raw.length) return null;
  const highest = Math.max(...raw);
  if (highest >= thresholds.gasCritical) return 'critical';
  return highest >= thresholds.gasWarning ? 'warning' : null;
}
