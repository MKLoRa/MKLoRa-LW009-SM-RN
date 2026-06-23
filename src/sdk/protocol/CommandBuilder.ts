/**
 * LW009-SM BLE command builder
 * Frame: HEAD(ED) + FLAG(1) + CMD(1 byte) + LEN(1) + DATA
 */

import {fetchHexValue} from '../../utils/BleHexUtils';

export const PROTOCOL = {
  HEAD: 'ed',
  FLAG_READ: '00',
  FLAG_WRITE: '01',
  FLAG_NOTIFY: '02',
  FLAG_PACKET_READ: '00',
  FLAG_PACKET_WRITE: '01',
  HEAD_PACKET: 'ee',
} as const;

export function normalizeCmd(cmd: number | string): string {
  if (typeof cmd === 'number') {
    return fetchHexValue(cmd, 1);
  }
  const s = cmd.toLowerCase().replace(/^0x/, '');
  return s.length <= 2 ? s.padStart(2, '0') : s.slice(-2);
}

export function buildReadCommand(cmd: number | string): string {
  return `${PROTOCOL.HEAD}${PROTOCOL.FLAG_READ}${normalizeCmd(cmd)}00`;
}

export function buildWriteCommand(cmd: number | string, dataHex: string): string {
  const data = dataHex.toLowerCase();
  const lenHex = fetchHexValue(data.length / 2, 1);
  return `${PROTOCOL.HEAD}${PROTOCOL.FLAG_WRITE}${normalizeCmd(cmd)}${lenHex}${data}`;
}

export function buildPacketReadCommand(cmd: number | string): string {
  return `${PROTOCOL.HEAD_PACKET}${PROTOCOL.FLAG_PACKET_READ}${normalizeCmd(cmd)}00`;
}

export function buildPacketWriteCommand(
  cmd: number | string,
  packetNum: number,
  packetSeq: number,
  dataHex: string,
): string {
  const data = dataHex.toLowerCase();
  const lenHex = fetchHexValue(data.length / 2, 1);
  const numHex = fetchHexValue(packetNum, 1);
  const seqHex = fetchHexValue(packetSeq, 1);
  return `${PROTOCOL.HEAD_PACKET}${PROTOCOL.FLAG_PACKET_WRITE}${normalizeCmd(cmd)}${numHex}${seqHex}${lenHex}${data}`;
}

/** AA00 密码 — 对齐 MKSMCentralManager sendPasswordToDevice */
export function buildPasswordCommand(password: string): string {
  let commandData = 'ed010108';
  for (let i = 0; i < password.length; i++) {
    commandData += fetchHexValue(password.charCodeAt(i), 1);
  }
  return commandData;
}

export function buildDeviceTimeCommand(timestamp: number): string {
  return buildWriteCommand(0x10, fetchHexValue(timestamp, 4));
}
