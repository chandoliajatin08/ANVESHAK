// Apply the same markers to the local HTTP and Firebase verification paths.
// Caller-provided readings must not override the origin of a manual test.
export function asTestPacket(readings) {
  return { ...readings, isSimulated: true, isTestPacket: true, source: 'test-packet' };
}
