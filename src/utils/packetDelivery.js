import { getDeviceConnectionStatus } from './formatters.js';

// Polling, SSE and Firebase may deliver the same normalized packet. Only
// compare observations within the same stream, never just a sequence number.
export function packetDelivery(previous, packet, now) {
  if (previous && previous.device === packet.device && previous.isSimulated === packet.isSimulated &&
      previous.heartbeat && packet.heartbeat) {
    const before = new Date(previous.heartbeat).getTime();
    const current = new Date(packet.heartbeat).getTime();
    if (before <= now && current < before) return 'ignore';
    if (current === before && JSON.stringify(previous) === JSON.stringify(packet)) return 'ignore';
  }

  const status = getDeviceConnectionStatus({ latestPacket: packet, liveLastPacketTime: now, now });
  return status.isFresh ? 'live' : 'snapshot';
}
