/**
 * MKSMSDKDataAdopter — TypeScript port of MKSMSDKDataAdopter.m
 */

import {
  binaryByHex,
  fetchHexValue,
  getDecimalStringWithHex,
  getDecimalWithHex,
  getHexByBinary,
} from '../utils/BleHexUtils';
import {
  BluetoothFixMechanism,
  DeviceMode,
  FilterByOther,
  LoRaWanRegion,
  PHYMode,
  PositioningStrategy,
  TxPower,
} from './MKSMSDKDefines';
import {utf8Decode} from '../utils/base64';

export function fetchTxPowerValueString(content: string): string {
  const map: Record<string, string> = {
    '08': '8dBm',
    '07': '7dBm',
    '06': '6dBm',
    '05': '5dBm',
    '04': '4dBm',
    '03': '3dBm',
    '02': '2dBm',
    '00': '0dBm',
    fc: '-4dBm',
    f8: '-8dBm',
    f4: '-12dBm',
    f0: '-16dBm',
    ec: '-20dBm',
    d8: '-40dBm',
  };
  return map[content.toLowerCase()] ?? '0dBm';
}

/** 对齐 iOS parseFilterAdvNameList: — 分包读取 041a 合并后的 chunk 列表 */
export function parseFilterAdvNameList(
  contentList: Uint8Array[] | null | undefined,
): string[] {
  if (!contentList?.length) {
    return [];
  }
  const totalLen = contentList.reduce((n, c) => n + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of contentList) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  const names: string[] = [];
  let index = 0;
  while (index < merged.length) {
    const subLen = merged[index];
    if (subLen <= 0 || index + 1 + subLen > merged.length) {
      break;
    }
    const sub = merged.subarray(index + 1, index + 1 + subLen);
    try {
      const name = utf8Decode(sub);
      if (name) {
        names.push(name);
      }
    } catch {
      /* skip invalid utf8 */
    }
    index += subLen + 1;
  }
  return names;
}

export function parseFilterMacList(content: string): string[] {
  if (!content || content.length < 4) {
    return [];
  }
  let index = 0;
  const dataList: string[] = [];
  for (let i = 0; i < content.length; i++) {
    if (index >= content.length) {
      break;
    }
    const subLen = getDecimalWithHex(content, index, 2);
    index += 2;
    if (content.length < index + subLen * 2) {
      break;
    }
    dataList.push(content.substring(index, index + subLen * 2));
    index += subLen * 2;
  }
  return dataList;
}

export function parseOtherRelationship(other: string): string {
  const map: Record<string, string> = {
    '00': '0',
    '01': '1',
    '02': '2',
    '03': '3',
    '04': '4',
    '05': '5',
  };
  return map[other] ?? '0';
}

export function parseOtherFilterConditionList(content: string): Array<{
  type: string;
  start: string;
  end: string;
  data: string;
}> {
  if (!content || content.length < 4) {
    return [];
  }
  let index = 0;
  const dataList: Array<{type: string; start: string; end: string; data: string}> = [];
  for (let i = 0; i < content.length; i++) {
    if (index >= content.length) {
      break;
    }
    const subLen = getDecimalWithHex(content, index, 2);
    index += 2;
    if (content.length < index + subLen * 2) {
      break;
    }
    const subContent = content.substring(index, index + subLen * 2);
    dataList.push({
      type: subContent.substring(0, 2),
      start: getDecimalStringWithHex(subContent, 2, 2),
      end: getDecimalStringWithHex(subContent, 4, 2),
      data: subContent.substring(6) || '',
    });
    index += subLen * 2;
  }
  return dataList;
}

export function parseTimingModeReportingTimePoint(content: string): Array<{
  hour: number;
  minuteGear: number;
}> {
  if (!content || content.length < 2 || content === '00') {
    return [];
  }
  const totalByte = content.length / 2;
  const tempList: Array<{hour: number; minuteGear: number}> = [];
  for (let i = 0; i < totalByte; i++) {
    const tempString = content.substring(i * 2, i * 2 + 2);
    const tempValue = getDecimalWithHex(tempString, 0, tempString.length);
    let hour = 0;
    let minuteGear = 0;
    if (tempValue < 96) {
      hour = Math.floor(tempValue / 4);
      minuteGear = tempValue % 4;
    }
    tempList.push({hour, minuteGear});
  }
  return tempList;
}

export function fetchIndicatorSettings(content: string): Record<string, boolean> {
  if (content.length < 4) {
    return {
      deviceState: false,
      lowPower: false,
      charging: false,
      fullCharge: false,
      bluetoothConnection: false,
      networkCheck: false,
      inFix: false,
      fixSuccessful: false,
      failToFix: false,
    };
  }
  const highBinary = binaryByHex(content.substring(0, 2));
  const lowBinary = binaryByHex(content.substring(2, 4));
  return {
    deviceState: lowBinary.charAt(7) === '1',
    lowPower: lowBinary.charAt(6) === '1',
    charging: lowBinary.charAt(5) === '1',
    fullCharge: lowBinary.charAt(4) === '1',
    bluetoothConnection: lowBinary.charAt(3) === '1',
    networkCheck: lowBinary.charAt(2) === '1',
    inFix: lowBinary.charAt(1) === '1',
    fixSuccessful: lowBinary.charAt(0) === '1',
    failToFix: highBinary.charAt(7) === '1',
  };
}

/** 与 iOS MKSMSDKDataAdopter lorawanRegionString: 枚举下标 → 设备频段 hex */
export function lorawanRegionString(region: LoRaWanRegion): string {
  switch (region) {
    case LoRaWanRegion.AS923:
      return '00';
    case LoRaWanRegion.AU915:
      return '01';
    case LoRaWanRegion.CN470:
      return '02';
    case LoRaWanRegion.CN779:
      return '03';
    case LoRaWanRegion.EU433:
      return '04';
    case LoRaWanRegion.EU868:
      return '05';
    case LoRaWanRegion.KR920:
      return '06';
    case LoRaWanRegion.IN865:
      return '07';
    case LoRaWanRegion.US915:
      return '08';
    case LoRaWanRegion.RU864:
      return '09';
    case LoRaWanRegion.AS923_1:
      return '0a';
    case LoRaWanRegion.AS923_2:
      return '0b';
    case LoRaWanRegion.AS923_3:
      return '0c';
    case LoRaWanRegion.AS923_4:
      return '0d';
    default:
      return '00';
  }
}

export function fetchTxPower(txPower: TxPower): string {
  const map: Record<TxPower, string> = {
    [TxPower.Neg40dBm]: 'd8',
    [TxPower.Neg20dBm]: 'ec',
    [TxPower.Neg16dBm]: 'f0',
    [TxPower.Neg12dBm]: 'f4',
    [TxPower.Neg8dBm]: 'f8',
    [TxPower.Neg4dBm]: 'fc',
    [TxPower.dBm0]: '00',
    [TxPower.dBm2]: '02',
    [TxPower.dBm3]: '03',
    [TxPower.dBm4]: '04',
    [TxPower.dBm5]: '05',
    [TxPower.dBm6]: '06',
    [TxPower.dBm7]: '07',
    [TxPower.dBm8]: '08',
  };
  return map[txPower];
}

export function fetchDeviceModeValue(deviceMode: DeviceMode): string {
  const map: Record<DeviceMode, string> = {
    [DeviceMode.Standby]: '00',
    [DeviceMode.Timing]: '01',
    [DeviceMode.Periodic]: '02',
    [DeviceMode.Motion]: '03',
  };
  return map[deviceMode];
}

export function fetchPositioningStrategyCommand(strategy: PositioningStrategy): string {
  const map: Record<PositioningStrategy, string> = {
    [PositioningStrategy.BLE]: '00',
    [PositioningStrategy.GPS]: '01',
    [PositioningStrategy.BLE_GPS]: '02',
  };
  return map[strategy] ?? '00';
}

/** 对齐 MKSMSDKDataAdopter fetchAlarmTypeCommand: */
export function fetchAlarmTypeCommand(alarmType: number): string {
  const map = ['00', '01', '02'] as const;
  return map[alarmType] ?? '00';
}

/** 对齐 MKSMSDKDataAdopter fetchSOSTriggerModeCommand: */
export function fetchSOSTriggerModeCommand(triggerMode: number): string {
  const map = ['00', '01', '02', '03', '04', '05', '06'] as const;
  return map[triggerMode] ?? '00';
}

/** 对齐 MKSMSDKDataAdopter fetchAlertTriggerModeCommand: */
export function fetchAlertTriggerModeCommand(triggerMode: number): string {
  const map = ['00', '01', '02', '03', '04', '05', '06'] as const;
  return map[triggerMode] ?? '00';
}

export function parseOtherRelationshipToCmd(relationship: FilterByOther): string {
  const map: Record<FilterByOther, string> = {
    [FilterByOther.A]: '00',
    [FilterByOther.AB]: '01',
    [FilterByOther.AOrB]: '02',
    [FilterByOther.ABC]: '03',
    [FilterByOther.ABOrC]: '04',
    [FilterByOther.AOrBOrC]: '05',
  };
  return map[relationship];
}

export function fetchBluetoothFixMechanismString(priority: BluetoothFixMechanism): string {
  return priority === BluetoothFixMechanism.RssiPriority ? '01' : '00';
}

/** 对齐 MKSMSDKDataAdopter fetchPHYTypeString: */
export function fetchPHYTypeString(mode: PHYMode): string {
  const map = ['00', '01', '02', '03'] as const;
  return map[mode] ?? '00';
}

export interface IndicatorSettings {
  deviceState: boolean;
  lowPower: boolean;
  charging: boolean;
  fullCharge: boolean;
  bluetoothConnection: boolean;
  networkCheck: boolean;
  inFix: boolean;
  fixSuccessful: boolean;
  failToFix: boolean;
}

/** 对齐 MKSMSDKDataAdopter parseIndicatorSettingsCommand: */
export function parseIndicatorSettingsCommand(protocol: IndicatorSettings): string {
  const lowString = `${protocol.fixSuccessful ? '1' : '0'}${protocol.inFix ? '1' : '0'}${protocol.networkCheck ? '1' : '0'}${protocol.bluetoothConnection ? '1' : '0'}${protocol.fullCharge ? '1' : '0'}${protocol.charging ? '1' : '0'}${protocol.lowPower ? '1' : '0'}${protocol.deviceState ? '1' : '0'}`;
  const lowHex = getHexByBinary(lowString);
  const highString = `0000011${protocol.failToFix ? '1' : '0'}`;
  const highHex = getHexByBinary(highString);
  return `${highHex}${lowHex}`;
}

export interface TimingModeTimePoint {
  hour: number;
  minuteGear: number;
}

export function fetchTimingModeReportingTimePoint(
  dataList: TimingModeTimePoint[],
): string {
  if (dataList.length > 10) {
    return '';
  }
  if (!dataList.length) {
    return '00';
  }
  let result = fetchHexValue(dataList.length, 1);
  for (const data of dataList) {
    if (data.hour < 0 || data.hour > 23 || data.minuteGear < 0 || data.minuteGear > 3) {
      return '';
    }
    const timeValue =
      data.hour === 0 && data.minuteGear === 0
        ? 96
        : 4 * data.hour + data.minuteGear;
    result += fetchHexValue(timeValue, 1);
  }
  return result;
}
