/**
 * MKCT config helpers — shared by MKSMInterfaceConfig (aligned with iOS MKSMInterface+MKCTConfig.m)
 */

import MKSMCentralManager from './MKSMCentralManager';
import {TaskOperationID} from './TaskOperationID';
import {
  checkHexCharacter,
  fetchHexValue,
  hexStringFromSignedNumber,
} from '../utils/BleHexUtils';
import {
  fetchAlarmTypeCommand,
  fetchAlertTriggerModeCommand,
  fetchBluetoothFixMechanismString,
  fetchPHYTypeString,
  fetchDeviceModeValue,
  fetchPositioningStrategyCommand,
  fetchSOSTriggerModeCommand,
  fetchTimingModeReportingTimePoint,
  fetchTxPower,
  parseIndicatorSettingsCommand,
  lorawanRegionString,
} from './MKSMSDKDataAdopter';
import type {
  IndicatorSettings,
  TimingModeTimePoint,
} from './MKSMSDKDataAdopter';
import {
  BluetoothFixMechanism,
  DeviceMode,
  FilterByOther,
  LoRaWanModem,
  LoRaWanRegion,
  PositioningStrategy,
  TxPower,
} from './MKSMSDKDefines';
import {parseOtherRelationshipToCmd} from './MKSMSDKDataAdopter';

export type {IndicatorSettings, TimingModeTimePoint};
export type SucBlock = () => void;
export type FailedBlock = (error: Error) => void;
export type SdkResponse = {msg: string; code: string; result: unknown};

const MAX_FILTER_CHUNK = 100;

export interface BLEFilterRawData {
  dataType?: string;
  minIndex: number;
  maxIndex: number;
  rawData: string;
}

function central() {
  return MKSMCentralManager.shared();
}

function unwrapResult(data: SdkResponse): Record<string, unknown> | undefined {
  const result = data.result;
  if (result && typeof result === 'object') {
    return result as Record<string, unknown>;
  }
  return undefined;
}

export function paramsError(failed?: FailedBlock): void {
  failed?.(new Error('Invalid params'));
}

/** 对齐 iOS [returnData[@"result"][@"success"] boolValue] */
export function isConfigSuccess(result: Record<string, unknown>): boolean {
  const v = result.success;
  return v === true || v === 1 || v === '1' || v === '01';
}

export function configData(
  taskID: TaskOperationID,
  commandData: string,
  suc?: SucBlock,
  failed?: FailedBlock,
): void {
  central().addTaskWithTaskID(
    taskID,
    commandData,
    data => {
      const inner = unwrapResult(data);
      if (!inner || !isConfigSuccess(inner)) {
        failed?.(new Error('Set params failed'));
        return;
      }
      suc?.();
    },
    failed,
  );
}

export function configBool(
  taskID: TaskOperationID,
  isOn: boolean,
  onCmd: string,
  offCmd: string,
  suc?: SucBlock,
  failed?: FailedBlock,
): void {
  configData(taskID, isOn ? onCmd : offCmd, suc, failed);
}

export function passwordToHex(password: string): string {
  let hex = '';
  for (let i = 0; i < password.length; i++) {
    hex += fetchHexValue(password.charCodeAt(i), 1);
  }
  return hex;
}

export function asciiToHex(str: string): string {
  let hex = '';
  for (let i = 0; i < str.length; i++) {
    hex += str.charCodeAt(i).toString(16);
  }
  return hex;
}

export function isAsciiString(str: string): boolean {
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    if (c < 0x20 || c > 0x7e) {
      return false;
    }
  }
  return true;
}

export function buildAsciiNameCommand(prefix: string, name: string): string | null {
  if (name.length > 16) {
    return null;
  }
  const body = asciiToHex(name);
  let len = name.length.toString(16);
  if (len.length === 1) {
    len = '0' + len;
  }
  return `${prefix}${len}${body}`;
}

/** Eddystone URL 等可变长 ASCII 内容（对齐 iOS ed0162 / ed016200） */
export function buildAsciiContentCommand(
  prefix: string,
  content: string,
  maxLen: number,
): string | null {
  if (content.length > maxLen || !isAsciiString(content)) {
    return null;
  }
  if (content.length === 0) {
    return `${prefix}00`;
  }
  return `${prefix}${fetchHexValue(content.length, 1)}${asciiToHex(content)}`;
}

export function buildHexFieldCommand(
  prefix: string,
  hex: string,
  exactLen: number,
): string | null {
  if (!hex || hex.length !== exactLen || !checkHexCharacter(hex)) {
    return null;
  }
  return prefix + hex;
}

export function buildVariableHexCommand(
  prefix: string,
  hex: string,
  maxBytes: number,
): string | null {
  const value = hex ?? '';
  // 对齐 iOS：可变长字段允许 0 字节（如 iBeacon UUID 清空 → ed015d00）
  if (value.length === 0) {
    return prefix + fetchHexValue(0, 1);
  }
  if (value.length % 2 !== 0 || !checkHexCharacter(value)) {
    return null;
  }
  if (value.length / 2 > maxBytes) {
    return null;
  }
  const len = fetchHexValue(value.length / 2, 1);
  return prefix + len + value;
}

export function buildFilterMacListCommand(macList: string[]): string | null {
  if (macList.length > 10) {
    return null;
  }
  let macString = '';
  for (const mac of macList) {
    if (mac.length % 2 !== 0 || !mac || mac.length > 12 || !checkHexCharacter(mac)) {
      return null;
    }
    macString += fetchHexValue(mac.length / 2, 1) + mac;
  }
  const dataLen = fetchHexValue(macString.length / 2, 1);
  return `ed0155${dataLen}${macString}`;
}

export function buildFilterTagOrTofListCommand(
  prefix: string,
  list: string[],
  maxHexLen: number,
): string | null {
  if (list.length > 10) {
    return null;
  }
  let body = '';
  for (const item of list) {
    if (item.length % 2 !== 0 || !item || item.length > maxHexLen || !checkHexCharacter(item)) {
      return null;
    }
    body += fetchHexValue(item.length / 2, 1) + item;
  }
  const dataLen = fetchHexValue(body.length / 2, 1);
  return prefix + dataLen + body;
}

export function isConfirmRawFilterProtocol(protocol: BLEFilterRawData): boolean {
  const p = {...protocol};
  if (!p.dataType) {
    p.dataType = '00';
  }
  if (p.dataType === '00') {
    p.minIndex = 0;
    p.maxIndex = 0;
  }
  if (!p.dataType || p.dataType.length !== 2 || !checkHexCharacter(p.dataType)) {
    return false;
  }
  if (p.minIndex === 0 && p.maxIndex === 0) {
    return (
      !!p.rawData &&
      p.rawData.length <= 58 &&
      checkHexCharacter(p.rawData) &&
      p.rawData.length % 2 === 0
    );
  }
  if (p.minIndex < 0 || p.minIndex > 29 || p.maxIndex < 0 || p.maxIndex > 29) {
    return false;
  }
  if (p.minIndex === 0 && p.maxIndex !== 0) {
    return false;
  }
  if (p.maxIndex < p.minIndex) {
    return false;
  }
  if (!p.rawData || p.rawData.length > 58 || !checkHexCharacter(p.rawData)) {
    return false;
  }
  const totalLen = (p.maxIndex - p.minIndex + 1) * 2;
  return p.rawData.length === totalLen;
}

export function buildFilterOtherConditionsCommand(
  conditions: BLEFilterRawData[],
): string | null {
  if (conditions.length > 3) {
    return null;
  }
  let dataContent = '';
  for (const protocol of conditions) {
    if (!isConfirmRawFilterProtocol(protocol)) {
      return null;
    }
    const start = fetchHexValue(protocol.minIndex, 1);
    const end = fetchHexValue(protocol.maxIndex, 1);
    const content = protocol.dataType + start + end + protocol.rawData;
    const tempLen = fetchHexValue(content.length / 2, 1);
    dataContent += tempLen + content;
  }
  const lenString = fetchHexValue(dataContent.length / 2, 1);
  return `ed017b${lenString}${dataContent}`;
}

export function configPayloadMessageType(
  taskID: TaskOperationID,
  prefix: string,
  type: number,
  times: number,
  suc?: SucBlock,
  failed?: FailedBlock,
): void {
  if (times < 1 || times > 4) {
    paramsError(failed);
    return;
  }
  const cmd =
    prefix + fetchHexValue(type, 1) + fetchHexValue(times, 1);
  configData(taskID, cmd, suc, failed);
}

/**
 * Adv Name 过滤列表 — ee 分包配置（CMD 0x5B，对齐 iOS pb_configFilterAdvNameList）
 */
export function sendChunkedAdvNameList(
  nameList: string[] | null | undefined,
  suc?: SucBlock,
  failed?: FailedBlock,
): void {
  const taskID = TaskOperationID.mk_sm_taskConfigFilterAdvNameListOperation;
  if (!nameList?.length) {
    configData(taskID, 'ee015b010000', suc, failed);
    return;
  }
  if (nameList.length > 10) {
    paramsError(failed);
    return;
  }
  let nameString = '';
  for (const name of nameList) {
    if (!name || name.length > 20 || !isAsciiString(name)) {
      paramsError(failed);
      return;
    }
    const ascii = asciiToHex(name);
    nameString += fetchHexValue(ascii.length / 2, 1) + ascii;
  }
  const totalLen = nameString.length / 2;
  const totalNum = Math.ceil(totalLen / MAX_FILTER_CHUNK);
  const payloadChunks: string[] = [];
  for (let i = 0; i < totalNum; i++) {
    const start = i * 2 * MAX_FILTER_CHUNK;
    payloadChunks.push(
      i === totalNum - 1
        ? nameString.substring(start)
        : nameString.substring(start, start + 2 * MAX_FILTER_CHUNK),
    );
  }
  const totalNumberHex = fetchHexValue(totalNum, 1);
  const writeCommands = payloadChunks.map(
    (chunk, index) =>
      `ee015b${totalNumberHex}${fetchHexValue(index, 1)}${fetchHexValue(chunk.length / 2, 1)}${chunk}`,
  );

  central().addChunkedConfigTask(
    taskID,
    writeCommands,
    data => {
      const inner = unwrapResult(data);
      if (!inner || !isConfigSuccess(inner)) {
        failed?.(new Error('Set params failed'));
        return;
      }
      suc?.();
    },
    failed,
  );
}

export {
  fetchAlarmTypeCommand,
  fetchAlertTriggerModeCommand,
  fetchBluetoothFixMechanismString,
  fetchPHYTypeString,
  fetchDeviceModeValue,
  fetchPositioningStrategyCommand,
  fetchSOSTriggerModeCommand,
  fetchTimingModeReportingTimePoint,
  fetchTxPower,
  parseIndicatorSettingsCommand,
  lorawanRegionString,
  parseOtherRelationshipToCmd,
};
