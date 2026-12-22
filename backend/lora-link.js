/**
 * LoRa link information for the dashboard.
 * "status" is true only when this packet actually arrived over LoRa.
 * Packet loss is counted from gaps in the LoRa sequence numbers.
 */
const loraLinkStats = new Map();
export function buildLoraInfo(deviceId, payload, source) {
  const viaLora = source === 'lora';
  let stats = loraLinkStats.get(deviceId);
  if (!stats) {
    stats = { lastSeq: null, received: 0, missed: 0, lastAt: null };
    loraLinkStats.set(deviceId, stats);
  }
  // The ESP32 sends its own unsigned 32-bit LoRa counter.
  const seq = payload.seq;
  if (viaLora && Number.isInteger(seq) && seq >= 0 && seq <= 0xffffffff) {
    stats.lastAt = Date.now();
    if (seq !== stats.lastSeq) {
      if (stats.lastSeq !== null && seq < stats.lastSeq) {
        // Keep the existing restart policy for a lower counter.
        stats.received = 0;
        stats.missed = 0;
      } else if (stats.lastSeq !== null) {
        stats.missed += seq - stats.lastSeq - 1;
      }
      stats.lastSeq = seq;
      stats.received += 1;
    }
  }
  const total = stats.received + stats.missed;
  return {
    status: viaLora,                                           // link active for this packet
    moduleReady: Boolean(payload.lora?.moduleReady ?? payload.lora?.status ?? false),
    rssi: viaLora ? payload.lora?.rssi ?? null : null,
    snr: viaLora ? payload.lora?.snr ?? null : null,
    packetsReceived: stats.received,
    packetLossPct: total > 0 ? Number(((stats.missed / total) * 100).toFixed(1)) : null,
    lastLoraPacketAt: stats.lastAt ? new Date(stats.lastAt).toISOString() : null,
  };
}
