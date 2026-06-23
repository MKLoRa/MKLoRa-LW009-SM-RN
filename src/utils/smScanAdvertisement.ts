/**
 * LW009-SM 扫描广播解析 — 严格对齐 MKSMCentralManager.m parseModelWithRssi
 *
 * iOS：scanForPeripheralsWithServices:AA13
 * 只读 kCBAdvDataServiceData[AA13]，必须正好 23 字节
 */
import {Device} from 'react-native-ble-plx';
import {PROTOCOL} from '../sdk/MKSMSDKDefines';
import {
  binaryByHex,
  getDecimalStringWithHex,
  hexStringFromData,
  signedHexTurnString,
} from './BleHexUtils';
import {base64ToBytes} from './base64';

const SM_SERVICE_UUID_SHORT = 'AA13';

function bytesFromEncodedField(raw: unknown): Uint8Array | null {
  if (typeof raw === 'string') {
    const bytes = base64ToBytes(raw);
    return bytes.length > 0 ? bytes : null;
  }
  if (raw instanceof Uint8Array) {
    return raw.length > 0 ? raw : null;
  }
  if (Array.isArray(raw)) {
    const bytes = Uint8Array.from(raw);
    return bytes.length > 0 ? bytes : null;
  }
  return null;
}

function isSmServiceUuid(uuid: string): boolean {
  const normalized = uuid.replace(/-/g, '').toUpperCase();
  if (normalized.startsWith('0000AA13')) {
    return true;
  }
  if (normalized === 'AA13') {
    return true;
  }
  const short = normalized.length >= 8 ? normalized.substring(4, 8) : normalized;
  return short === SM_SERVICE_UUID_SHORT;
}

function normalizeAa13Payload(bytes: Uint8Array): Uint8Array | null {
  if (bytes.length === PROTOCOL.ADV_PAYLOAD_LEN) {
    return bytes;
  }
  if (bytes.length > PROTOCOL.ADV_PAYLOAD_LEN) {
    return bytes.subarray(0, PROTOCOL.ADV_PAYLOAD_LEN);
  }
  return null;
}

export function getSmScanServiceFilter(): string[] {
  return [...PROTOCOL.SCAN_SERVICE_UUIDS];
}

export function hasSmServiceData(device: Device): boolean {
  return extractAa13FromServiceDataMap(
    device.serviceData as Record<string, unknown> | null,
  ) != null;
}

function extractAa13FromServiceDataMap(
  serviceData: Record<string, unknown> | null | undefined,
): Uint8Array | null {
  if (!serviceData) {
    return null;
  }
  for (const [uuid, value] of Object.entries(serviceData)) {
    if (!isSmServiceUuid(uuid)) {
      continue;
    }
    const bytes = bytesFromEncodedField(value);
    return bytes ? normalizeAa13Payload(bytes) : null;
  }
  return null;
}

function extractSmServiceDataFromBytes(raw: Uint8Array): Uint8Array | null {
  let offset = 0;
  while (offset < raw.length) {
    const len = raw[offset];
    if (len === 0) {
      break;
    }
    if (offset + 1 + len > raw.length) {
      break;
    }
    const type = raw[offset + 1];
    const data = raw.subarray(offset + 2, offset + 1 + len);
    if (type === 0x16 && data.length >= 2) {
      const uuidShort = ((data[1] << 8) | data[0]).toString(16).toUpperCase().padStart(4, '0');
      if (uuidShort === SM_SERVICE_UUID_SHORT) {
        const normalized = normalizeAa13Payload(data.subarray(2));
        if (normalized) {
          return normalized;
        }
      }
    }
    offset += len + 1;
  }
  for (let i = 0; i + 4 < raw.length; i += 1) {
    if (raw[i + 1] === 0x16 && raw[i + 2] === 0x13 && raw[i + 3] === 0xaa) {
      const normalized = normalizeAa13Payload(
        raw.subarray(i + 4, i + 4 + PROTOCOL.ADV_PAYLOAD_LEN),
      );
      if (normalized) {
        return normalized;
      }
    }
  }
  return null;
}

/** 对齐 iOS：只取 AA13 Service Data 23 字节 */
export function extractSmServiceDataHex(
  device: Device,
  cached?: Uint8Array | null,
  mergedServiceData?: Record<string, unknown> | null,
): string | null {
  if (cached?.length === PROTOCOL.ADV_PAYLOAD_LEN) {
    return hexStringFromData(cached);
  }

  const fromMerged = extractAa13FromServiceDataMap(mergedServiceData);
  if (fromMerged) {
    return hexStringFromData(fromMerged);
  }

  const fromDevice = extractAa13FromServiceDataMap(
    device.serviceData as Record<string, unknown> | null,
  );
  if (fromDevice) {
    return hexStringFromData(fromDevice);
  }

  if (device.rawScanRecord) {
    const fromRaw = extractSmServiceDataFromBytes(base64ToBytes(device.rawScanRecord));
    if (fromRaw) {
      return hexStringFromData(fromRaw);
    }
  }

  return null;
}

/** 对齐 MKSMCentralManager.m parseModelWithRssi */
export function parseSmServiceDataHex(content: string): {
  deviceType: string;
  macAddress: string;
  voltage: string;
  lowPower: boolean;
  needPassword: boolean;
  parked: boolean;
  parkDetectionMode: string;
  selfTestStatus: string;
  parkCalibrationStatus: boolean;
  echoData: string;
  m_xData: number;
  m_yData: number;
  m_zData: number;
  timestamp: string;
  supportT: boolean;
  temperature: string;
} | null {
  if (!content || content.length !== PROTOCOL.ADV_CONTENT_HEX_LEN) {
    return null;
  }

  const deviceType = content.substring(0, 2);
  const tempMac = content.substring(2, 14).toUpperCase();
  const macAddress = `${tempMac.substring(0, 2)}:${tempMac.substring(2, 4)}:${tempMac.substring(4, 6)}:${tempMac.substring(6, 8)}:${tempMac.substring(8, 10)}:${tempMac.substring(10, 12)}`;

  const voltage = getDecimalStringWithHex(content, 14, 4);

  const binary = binaryByHex(content.substring(18, 20));

  const lowPower = binary.charAt(0) === '1';
  const needPassword = binary.charAt(1) === '1';
  const parked = binary.charAt(2) === '1';

  let parkDetectionMode = '0';
  const modeBits = binary.substring(3, 5);
  if (modeBits === '01') {
    parkDetectionMode = '1';
  } else if (modeBits === '10') {
    parkDetectionMode = '2';
  }

  let selfTestStatus = '0';
  const testBits = binary.substring(5, 7);
  if (testBits === '01') {
    selfTestStatus = '1';
  } else if (testBits === '10' || testBits === '11') {
    selfTestStatus = '2';
  }

  const parkCalibrationStatus = binary.charAt(7) === '1';

  const echoData = getDecimalStringWithHex(content, 20, 4);

  const m_xData = parseInt(signedHexTurnString(content.substring(24, 28)), 10);
  const m_yData = parseInt(signedHexTurnString(content.substring(28, 32)), 10);
  const m_zData = parseInt(signedHexTurnString(content.substring(32, 36)), 10);

  const timestamp = getDecimalStringWithHex(content, 36, 8);

  const tempByte = content.substring(44, 46).toLowerCase();
  const supportT = tempByte !== 'ff';
  let temperature = '';
  if (supportT) {
    temperature = signedHexTurnString(tempByte);
  }

  return {
    deviceType,
    macAddress,
    voltage,
    lowPower,
    needPassword,
    parked,
    parkDetectionMode,
    selfTestStatus,
    parkCalibrationStatus,
    echoData,
    m_xData: Number.isFinite(m_xData) ? m_xData : 0,
    m_yData: Number.isFinite(m_yData) ? m_yData : 0,
    m_zData: Number.isFinite(m_zData) ? m_zData : 0,
    timestamp,
    supportT,
    temperature,
  };
}
