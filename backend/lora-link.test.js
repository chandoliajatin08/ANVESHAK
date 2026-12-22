import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLoraInfo } from './lora-link.js';
import { parseLoraLine } from './lora-parser.js';

function receive(device, seq) {
  const packet = parseLoraLine(
    `[ANVESHAK_LORA]ANV,${device},${seq},NORMAL,0,0,400,-1,410,-1,0,0,1,0,0,0,25,0,0,0,0,1,0,0,0|-71|8.2`
  );
  return buildLoraInfo(device, packet, 'lora');
}

test('repeating a sequence cannot hide a missing packet', () => {
  receive('A', 10);
  assert.equal(receive('A', 12).packetLossPct, 33.3);
  const repeat = receive('A', 12);
  assert.equal(repeat.packetsReceived, 2);
  assert.equal(repeat.packetLossPct, 33.3);
  assert.equal(repeat.rssi, -71);
  assert.equal(receive('A', 13).packetLossPct, 25);
});

test('invalid counter values do not reset history or create gaps', () => {
  receive('B', 10);
  receive('B', 12);
  for (const seq of ['', -1, 12.5, 4294967296, 'bad']) {
    const result = receive('B', seq);
    assert.equal(result.status, true);
    assert.equal(result.packetsReceived, 2, String(seq));
    assert.equal(result.packetLossPct, 33.3);
  }
  assert.equal(receive('B', 14).packetLossPct, 40);
});

test('devices and other transports cannot advance a helmet counter', () => {
  receive('C', 1);
  receive('D', 100);
  const usb = buildLoraInfo('C', { seq: 2 }, 'usb-serial');
  assert.equal(usb.status, false);
  assert.equal(usb.packetsReceived, 1);
  assert.equal(usb.rssi, null);
  assert.equal(receive('C', 3).packetLossPct, 33.3);
  assert.equal(receive('D', 101).packetLossPct, 0);
});

test('a lower counter still starts a new session including rollover to zero', () => {
  receive('E', 4294967293);
  assert.equal(receive('E', 4294967295).packetLossPct, 33.3);
  const restart = receive('E', 0);
  assert.equal(restart.packetsReceived, 1);
  assert.equal(restart.packetLossPct, 0);
});
