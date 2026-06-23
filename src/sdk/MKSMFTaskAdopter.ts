/**
 * MKSMFTaskAdopter — TypeScript port of MKSMTaskAdopter.m
 */

import {
  hexStringFromData,
  getDecimalWithHex,
  getDecimalStringWithHex,
  signedHexTurnString,
} from '../utils/BleHexUtils';
import {TaskOperationID} from './TaskOperationID';
import {
  fetchTxPowerValueString,
  parseFilterMacList,
  parseTimingModeReportingTimePoint,
  parseOtherRelationship,
  parseOtherFilterConditionList,
} from './MKSMSDKDataAdopter';

export const mk_sm_totalNumKey = 'mk_sm_totalNumKey';
export const mk_sm_totalIndexKey = 'mk_sm_totalIndexKey';
export const mk_sm_contentKey = 'mk_sm_contentKey';

export type TaskParseResult =
  | {operationID: TaskOperationID; result: Record<string, unknown>}
  | {};

function normalizeUuid(uuid: string): string {
  const n = uuid.replace(/-/g, '').toUpperCase();
  return n.length >= 8 ? n.substring(4, 8) : n;
}

function hexSubstring(hex: string, start: number, length: number): string {
  return hex.substring(start, start + length);
}

function utf8StringFromData(data: Uint8Array, start: number): string {
  const slice = data.subarray(start);
  let raw = '';
  for (let i = 0; i < slice.length; i++) {
    raw += String.fromCharCode(slice[i]);
  }
  try {
    return decodeURIComponent(escape(raw));
  } catch {
    return raw;
  }
}

function isValidStr(value: string | null | undefined): boolean {
  return typeof value === 'string' && value !== '';
}

function isValidArray(value: unknown): value is unknown[] {
  return Array.isArray(value) && value.length > 0;
}

const HEX_BINARY_MAP: Record<string, string> = {
  '0': '0000', '1': '0001', '2': '0010', '3': '0011', '4': '0100', '5': '0101',
  '6': '0110', '7': '0111', '8': '1000', '9': '1001', A: '1010', a: '1010',
  B: '1011', b: '1011', C: '1100', c: '1100', D: '1101', d: '1101',
  E: '1110', e: '1110', F: '1111', f: '1111',
};

function binaryByHex(hex: string): string {
  if (!isValidStr(hex) || !/^[0-9A-Fa-f]+$/.test(hex)) {
    return '';
  }
  let normalized = hex;
  if (normalized.length % 2 !== 0) {
    normalized = '0'.repeat(2 - (normalized.length % 2)) + normalized;
  }
  let binaryString = '';
  for (let i = 0; i < normalized.length; i++) {
    binaryString += HEX_BINARY_MAP[normalized[i]] ?? '';
  }
  return binaryString;
}

function dataParserGetDataSuccess(
  returnData: Record<string, unknown> | null | undefined,
  operationID: TaskOperationID,
): TaskParseResult {
  if (!returnData) {
    return {};
  }
  return {operationID, result: returnData};
}

function parseCustomData(readData: Uint8Array): TaskParseResult {
  const readString = hexStringFromData(readData);
  const headerString = readString.substring(0, 2);
  if (headerString === 'ee') {
    return parsePacketData(readData);
  }
  if (headerString !== 'ed') {
    return {};
  }
  const dataLen = getDecimalWithHex(readString, 6, 2);
  const frameLen = dataLen + 4;
  if (readData.length < frameLen) {
    return {};
  }
  const frame = readData.subarray(0, frameLen);
  const frameHex = hexStringFromData(frame);
  const flag = frameHex.substring(2, 4);
  const cmd = frameHex.substring(4, 6);
  const content = frameHex.substring(8, 8 + dataLen * 2);
  if (flag === '00') {
    return parseCustomReadData(content, cmd, frame);
  }
  if (flag === '01') {
    return parseCustomConfigData(content, cmd);
  }
  return {};
}

function parsePacketData(readData: Uint8Array): TaskParseResult {
  const readString = hexStringFromData(readData);
  const flag = readString.substring(2, 4);
  const cmd = readString.substring(4, 6);
  if (flag === '00') {
    const totalNum = getDecimalStringWithHex(readString, 6, 2);
    const index = getDecimalStringWithHex(readString, 8, 2);
    const len = getDecimalWithHex(readString, 10, 2);
    if (Number(index) >= Number(totalNum)) {
      return {};
    }
    let operationID = TaskOperationID.mk_sm_defaultTaskOperationID;
    const subData = readData.subarray(6, 6 + len);
    const resultDic: Record<string, unknown> = {
      [mk_sm_totalNumKey]: totalNum,
      [mk_sm_totalIndexKey]: index,
      [mk_sm_contentKey]: subData,
    };
    if (cmd === '58') {
      operationID = TaskOperationID.mk_sm_taskReadFilterAdvNameListOperation;
    }
    return dataParserGetDataSuccess(resultDic, operationID);
  }
  if (flag === '01') {
    let operationID = TaskOperationID.mk_sm_defaultTaskOperationID;
    const content = readString.substring(8, 10);
    const success = content === '01';
    if (cmd === '58') {
      operationID = TaskOperationID.mk_sm_taskConfigFilterAdvNameListOperation;
    }
    return dataParserGetDataSuccess({success}, operationID);
  }
  return {};
}

function parseCustomReadData(
  content: string,
  cmd: string,
  data: Uint8Array,
): TaskParseResult {
  let operationID = TaskOperationID.mk_sm_defaultTaskOperationID;
  let result: Record<string, unknown> = {};

  if (cmd === '01') {
    // 预留
  } else if (cmd === '3e') {
    // 读取从机工作状态
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadParkingPartStatusOperation;
  } else if (cmd === '3f') {
    // 读取停车检测灵敏度
    const sensitivity = getDecimalStringWithHex(content, 0, content.length);
    result = { sensitivity };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionSensitivityOperation;
  } else if (cmd === '40') {
    // 读取停车检测模式
    const alogorithms = getDecimalStringWithHex(content, 0, content.length);
    result = { alogorithms };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionAlogorithmsOperation;
  } else if (cmd === '41') {
    // 读取停车检测周期
    const cycle = getDecimalStringWithHex(content, 0, content.length);
    result = { cycle };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionCycleOperation;
  } else if (cmd === '42') {
    // 读取停车检测确认周期
    const duration = getDecimalStringWithHex(content, 0, content.length);
    result = { duration };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionConfirmationDurationOperation;
  } else if (cmd === '43') {
    // 读取停车检测阈值
    const xAxis = getDecimalStringWithHex(content, 0, 4);
    const yAxis = getDecimalStringWithHex(content, 4, 4);
    const zAxis = getDecimalStringWithHex(content, 8, 4);
    result = { xAxis, yAxis, zAxis };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionThresholdOperation;
  } else if (cmd === '44') {
    // 读取车位类型
    const type = getDecimalStringWithHex(content, 0, content.length);
    result = { type };
    operationID = TaskOperationID.mk_sm_taskReadParkingSlotTypeOperation;
  } else if (cmd === '45') {
    // 读取自校准功能开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadSelfCalibrationSwitchOperation;
  } else if (cmd === '46') {
    // 读取自校准触发值
    const value = getDecimalStringWithHex(content, 0, content.length);
    result = { value };
    operationID = TaskOperationID.mk_sm_taskReadSelfCalibrationTriggerValueOperation;
  } else if (cmd === '47') {
    // 读取自校准延时采样时间
    const time = getDecimalStringWithHex(content, 0, content.length);
    result = { time };
    operationID = TaskOperationID.mk_sm_taskReadSelfCalibrationDelayTimeOperation;
  } else if (cmd === '49') {
    // 读取从机日志开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadParkingSystemLogsOperation;
  } else if (cmd === '14') {
    // 读取时区
    result = { timeZone: signedHexTurnString(content) };
    operationID = TaskOperationID.mk_sm_taskReadTimeZoneOperation;
  } else if (cmd === '15') {
    // 读取MAC地址
    const macAddress = `${hexSubstring(content, 0, 2)}:${hexSubstring(content, 2, 2)}:${hexSubstring(content, 4, 2)}:${hexSubstring(content, 6, 2)}:${hexSubstring(content, 8, 2)}:${hexSubstring(content, 10, 2)}`;
    result = { macAddress: macAddress.toUpperCase() };
    operationID = TaskOperationID.mk_sm_taskReadMacAddressOperation;
  } else if (cmd === '16') {
    // 读取自检故障原因
    result = { status: content };
    operationID = TaskOperationID.mk_sm_taskReadSelftestStatusOperation;
  } else if (cmd === '17') {
    // 读取产测状态
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadPCBAStatusOperation;
  } else if (cmd === '19') {
    // 读取电池电压
    const voltage = getDecimalStringWithHex(content, 0, content.length);
    result = { voltage };
    operationID = TaskOperationID.mk_sm_taskReadBatteryVoltageOperation;
  } else if (cmd === '1b') {
    // 读取关机信息上报
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadShutdownPayloadStatusOperation;
  } else if (cmd === '1c') {
    // 读取低电触发心跳开关状态
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadLowPowerPayloadStatusOperation;
  } else if (cmd === '1d') {
    // 读取设备心跳间隔
    const interval = getDecimalStringWithHex(content, 0, content.length);
    result = { interval };
    operationID = TaskOperationID.mk_sm_taskReadHeartbeatIntervalOperation;
  } else if (cmd === '1e') {
    // 读取停车检测包上报类型
    const parkingStatus = hexSubstring(content, 0, 2) === '01';
    const beaconStatus = hexSubstring(content, 2, 2) === '01';
    result = { parkingStatus, beaconStatus };
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionPackageOperation;
  } else if (cmd === '1f') {
    // 读取蓝牙定位超时时间
    const timeout = getDecimalStringWithHex(content, 0, content.length);
    result = { timeout };
    operationID = TaskOperationID.mk_sm_taskReadBlePositioningTimeoutOperation;
  } else if (cmd === '20') {
    // 读取蓝牙定位MAC数量
    const number = getDecimalStringWithHex(content, 0, content.length);
    result = { number };
    operationID = TaskOperationID.mk_sm_taskReadBlePositioningNumberOfMacOperation;
  } else if (cmd === '21') {
    // 读取无车校准状态
    result = { status: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadCalibrationStatusOperation;
  } else if (cmd === '22') {
    // 读取从机版本
    const firmware = getDecimalStringWithHex(content, 0, 2);
    const hardware = getDecimalStringWithHex(content, 2, 2);
    const protocolVersion = getDecimalStringWithHex(content, 4, 2);
    result = { firmware, hardware, protocolVersion };
    operationID = TaskOperationID.mk_sm_taskReadSlaveSystemInfoOperation;
  } else if (cmd === '30') {
    // 读取密码开关
    result = { need: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadConnectationNeedPasswordOperation;
  } else if (cmd === '31') {
    // 读取密码
    const password = utf8StringFromData(data, 4);
    result = { password: isValidStr(password) ? password : '' };
    operationID = TaskOperationID.mk_sm_taskReadPasswordOperation;
  } else if (cmd === '32') {
    // 读取广播超时时长
    const timeout = getDecimalStringWithHex(content, 0, content.length);
    result = { timeout };
    operationID = TaskOperationID.mk_sm_taskReadBroadcastTimeoutOperation;
  } else if (cmd === '33') {
    // 读取设备Tx Power
    const txPower = fetchTxPowerValueString(content);
    result = { txPower };
    operationID = TaskOperationID.mk_sm_taskReadTxPowerOperation;
  } else if (cmd === '34') {
    // 读取设备广播名称
    const deviceName = utf8StringFromData(data, 4);
    result = { deviceName: isValidStr(deviceName) ? deviceName : '' };
    operationID = TaskOperationID.mk_sm_taskReadDeviceNameOperation;
  } else if (cmd === '35') {
    // 读取广播间隔
    const interval = getDecimalStringWithHex(content, 0, content.length);
    result = { interval };
    operationID = TaskOperationID.mk_sm_taskReadAdvIntervalOperation;
  } else if (cmd === '50') {
    // 读取蓝牙扫描phy选择
    const phyType = getDecimalStringWithHex(content, 0, content.length);
    result = { phyType };
    operationID = TaskOperationID.mk_sm_taskReadScanningPHYTypeOperation;
  } else if (cmd === '51') {
    // 读取RSSI过滤规则
    result = { rssi: String(parseInt(signedHexTurnString(content), 10) || 0) };
    operationID = TaskOperationID.mk_sm_taskReadRssiFilterValueOperation;
  } else if (cmd === '52') {
    // 读取广播内容过滤逻辑
    const relationship = getDecimalStringWithHex(content, 0, content.length);
    result = { relationship };
    operationID = TaskOperationID.mk_sm_taskReadFilterRelationshipOperation;
  } else if (cmd === '53') {
    // 读取精准过滤MAC开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByMacPreciseMatchOperation;
  } else if (cmd === '54') {
    // 读取反向过滤MAC开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByMacReverseFilterOperation;
  } else if (cmd === '55') {
    // 读取MAC过滤列表
    const macList = parseFilterMacList(content);
    result = { macList: isValidArray(macList) ? macList : [] };
    operationID = TaskOperationID.mk_sm_taskReadFilterMACAddressListOperation;
  } else if (cmd === '56') {
    // 读取精准过滤Adv Name开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByAdvNamePreciseMatchOperation;
  } else if (cmd === '57') {
    // 读取反向过滤Adv Name开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByAdvNameReverseFilterOperation;
  } else if (cmd === '59') {
    // 读取过滤设备类型开关
    const iBeacon = hexSubstring(content, 0, 2) === '01';
    const uid = hexSubstring(content, 2, 2) === '01';
    const url = hexSubstring(content, 4, 2) === '01';
    const tlm = hexSubstring(content, 6, 2) === '01';
    const bxp_beacon = hexSubstring(content, 8, 2) === '01';
    const bxp_deviceInfo = hexSubstring(content, 10, 2) === '01';
    const bxp_acc = hexSubstring(content, 12, 2) === '01';
    const bxp_th = hexSubstring(content, 14, 2) === '01';
    const bxp_button = hexSubstring(content, 16, 2) === '01';
    const bxp_tag = hexSubstring(content, 18, 2) === '01';
    const pir = hexSubstring(content, 20, 2) === '01';
    const other = hexSubstring(content, 22, 2) === '01';
    result = { iBeacon, uid, url, tlm, bxp_beacon, bxp_deviceInfo, bxp_acc, bxp_th, bxp_button, bxp_tag, pir, other };
    operationID = TaskOperationID.mk_sm_taskReadFilterTypeStatusOperation;
  } else if (cmd === '5a') {
    // 读取iBeacon类型过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBeaconStatusOperation;
  } else if (cmd === '5b') {
    // 读取iBeacon类型过滤的Major范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBeaconMajorRangeOperation;
  } else if (cmd === '5c') {
    // 读取iBeacon类型过滤的Minor范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBeaconMinorRangeOperation;
  } else if (cmd === '5d') {
    // 读取iBeacon类型过滤的UUID
    result = { uuid: content };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBeaconUUIDOperation;
  } else if (cmd === '5e') {
    // 读取UID类型过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByUIDStatusOperation;
  } else if (cmd === '5f') {
    // 读取UID类型过滤的Namespace ID
    result = { namespaceID: content };
    operationID = TaskOperationID.mk_sm_taskReadFilterByUIDNamespaceIDOperation;
  } else if (cmd === '60') {
    // 读取UID类型过滤的Instance ID
    result = { instanceID: content };
    operationID = TaskOperationID.mk_sm_taskReadFilterByUIDInstanceIDOperation;
  } else if (cmd === '61') {
    // 读取URL类型过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByURLStatusOperation;
  } else if (cmd === '62') {
    // 读取URL类型过滤内容
    const url = content.length > 0 ? utf8StringFromData(data, 4) : '';
    result = { url: isValidStr(url) ? url : '' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByURLContentOperation;
  } else if (cmd === '63') {
    // 读取TLM类型过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByTLMStatusOperation;
  } else if (cmd === '64') {
    // 读取TLM过滤数据类型
    const version = getDecimalStringWithHex(content, 0, content.length);
    result = { version };
    operationID = TaskOperationID.mk_sm_taskReadFilterByTLMVersionOperation;
  } else if (cmd === '65') {
    // 读取BXP-iBeacon类型过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBXPBeaconStatusOperation;
  } else if (cmd === '66') {
    // 读取BXP-iBeacon类型过滤的Major范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBXPBeaconMajorRangeOperation;
  } else if (cmd === '67') {
    // 读取iBeacon类型过滤的Minor范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBXPBeaconMinorRangeOperation;
  } else if (cmd === '68') {
    // 读取iBeacon类型过滤的UUID
    result = { uuid: content };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBXPBeaconUUIDOperation;
  } else if (cmd === '6c') {
    // 读取BXP-Button过滤条件开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadBXPButtonFilterStatusOperation;
  } else if (cmd === '6d') {
    // 读取BXP-Button报警过滤开关
    const singlePresse = hexSubstring(content, 0, 2) === '01';
    const doublePresse = hexSubstring(content, 2, 2) === '01';
    const longPresse = hexSubstring(content, 4, 2) === '01';
    const abnormal = hexSubstring(content, 6, 2) === '01';
    result = { singlePresse, doublePresse, longPresse, abnormal };
    operationID = TaskOperationID.mk_sm_taskReadBXPButtonAlarmFilterStatusOperation;
  } else if (cmd === '6e') {
    // 读取BXP-TagID类型开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByBXPTagIDStatusOperation;
  } else if (cmd === '6f') {
    // 读取BXP-TagID类型精准过滤tagID开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadPreciseMatchTagIDStatusOperation;
  } else if (cmd === '70') {
    // 读取读取BXP-TagID类型反向过滤tagID开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadReverseFilterTagIDStatusOperation;
  } else if (cmd === '71') {
    // 读取BXP-TagID过滤规则
    const tagIDList = parseFilterMacList(content);
    result = { tagIDList: isValidArray(tagIDList) ? tagIDList : [] };
    operationID = TaskOperationID.mk_sm_taskReadFilterBXPTagIDListOperation;
  } else if (cmd === '72') {
    // 读取PIR过滤开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirStatusOperation;
  } else if (cmd === '73') {
    // 读取PIR设备过滤sensor_detection_status
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirDetectionStatusOperation;
  } else if (cmd === '74') {
    // 读取PIR设备过滤sensor_sensitivity
    const sensitivity = getDecimalStringWithHex(content, 0, content.length);
    result = { sensitivity };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirSensorSensitivityOperation;
  } else if (cmd === '75') {
    // 读取PIR设备过滤door_status
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirDoorStatusOperation;
  } else if (cmd === '76') {
    // 读取PIR设备过滤delay_response_status
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirDelayResponseStatusOperation;
  } else if (cmd === '77') {
    // 读取PIR设备Major过滤范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirMajorRangeOperation;
  } else if (cmd === '78') {
    // 读取PIR设备Minor过滤范围
    const minValue = getDecimalStringWithHex(content, 0, 4);
    const maxValue = getDecimalStringWithHex(content, 4, 4);
    result = { maxValue, minValue };
    operationID = TaskOperationID.mk_sm_taskReadFilterByPirMinorRangeOperation;
  } else if (cmd === '79') {
    // 读取Other过滤条件开关
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadFilterByOtherStatusOperation;
  } else if (cmd === '7a') {
    // 读取Other过滤条件的逻辑关系
    const relationship = parseOtherRelationship(content);
    result = { relationship };
    operationID = TaskOperationID.mk_sm_taskReadFilterByOtherRelationshipOperation;
  } else if (cmd === '7b') {
    // 读取Other的过滤条件列表
    const conditionList = parseOtherFilterConditionList(content);
    result = { conditionList };
    operationID = TaskOperationID.mk_sm_taskReadFilterByOtherConditionsOperation;
  } else if (cmd === '90') {
    // 读取LoRaWAN网络状态
    const status = getDecimalStringWithHex(content, 0, content.length);
    result = { status };
    operationID = TaskOperationID.mk_sm_taskReadLorawanNetworkStatusOperation;
  } else if (cmd === '91') {
    // 读取LoRaWAN频段
    const region = getDecimalStringWithHex(content, 0, content.length);
    result = { region };
    operationID = TaskOperationID.mk_sm_taskReadLorawanRegionOperation;
  } else if (cmd === '92') {
    // 读取LoRaWAN入网类型
    const modem = getDecimalStringWithHex(content, 0, content.length);
    result = { modem };
    operationID = TaskOperationID.mk_sm_taskReadLorawanModemOperation;
  } else if (cmd === '93') {
    // 读取LoRaWAN DEVEUI
    result = { devEUI: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanDEVEUIOperation;
  } else if (cmd === '94') {
    // 读取LoRaWAN APPEUI
    result = { appEUI: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanAPPEUIOperation;
  } else if (cmd === '95') {
    // 读取LoRaWAN APPKEY
    result = { appKey: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanAPPKEYOperation;
  } else if (cmd === '96') {
    // 读取LoRaWAN DEVADDR
    result = { devAddr: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanDEVADDROperation;
  } else if (cmd === '97') {
    // 读取LoRaWAN APPSKEY
    result = { appSkey: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanAPPSKEYOperation;
  } else if (cmd === '98') {
    // 读取LoRaWAN nwkSkey
    result = { nwkSkey: content };
    operationID = TaskOperationID.mk_sm_taskReadLorawanNWKSKEYOperation;
  } else if (cmd === '99') {
    // 读取LoRaWAN CH
    const CHL = getDecimalStringWithHex(content, 0, 2);
    const CHH = getDecimalStringWithHex(content, 2, 2);
    result = { CHL, CHH };
    operationID = TaskOperationID.mk_sm_taskReadLorawanCHOperation;
  } else if (cmd === '9a') {
    // 读取LoRaWAN DR
    const DR = getDecimalStringWithHex(content, 0, content.length);
    result = { DR };
    operationID = TaskOperationID.mk_sm_taskReadLorawanDROperation;
  } else if (cmd === '9b') {
    // 读取LoRaWAN 数据发送策略
    const isOn = hexSubstring(content, 0, 2) === '01';
    const transmissions = getDecimalStringWithHex(content, 2, 2);
    const DRL = getDecimalStringWithHex(content, 4, 2);
    const DRH = getDecimalStringWithHex(content, 6, 2);
    result = { isOn, transmissions, DRL, DRH };
    operationID = TaskOperationID.mk_sm_taskReadLorawanUplinkStrategyOperation;
  } else if (cmd === '9c') {
    // 读取LoRaWAN duty cycle
    result = { isOn: content === '01' };
    operationID = TaskOperationID.mk_sm_taskReadLorawanDutyCycleStatusOperation;
  } else if (cmd === '9d') {
    // 读取ADR_ACK_LIMIT
    const value = getDecimalStringWithHex(content, 0, content.length);
    result = { value };
    operationID = TaskOperationID.mk_sm_taskReadLorawanADRACKLimitOperation;
  } else if (cmd === '9e') {
    // 读取ADR_ACK_DELAY
    const value = getDecimalStringWithHex(content, 0, content.length);
    result = { value };
    operationID = TaskOperationID.mk_sm_taskReadLorawanADRACKDelayOperation;
  } else if (cmd === '9f') {
    // 读取LoRaWAN devtime指令同步间隔
    const interval = getDecimalStringWithHex(content, 0, content.length);
    result = { interval };
    operationID = TaskOperationID.mk_sm_taskReadLorawanDevTimeSyncIntervalOperation;
  } else if (cmd === 'a0') {
    // 读取LoRaWAN LinkCheckReq指令间隔
    const interval = getDecimalStringWithHex(content, 0, content.length);
    result = { interval };
    operationID = TaskOperationID.mk_sm_taskReadLorawanNetworkCheckIntervalOperation;
  } else if (cmd === 'a1') {
    // 读取心跳数据包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadHeartbeatPayloadDataOperation;
  } else if (cmd === 'a2') {
    // 读取车位信息包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadParkingInfoPayloadDataOperation;
  } else if (cmd === 'a3') {
    // 读取车位Beacon信息包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadBeaconPayloadDataOperation;
  } else if (cmd === 'a4') {
    // 读取低电状态数据包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadLowPowerPayloadDataOperation;
  } else if (cmd === 'a5') {
    // 读取关机信息包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadShutDownPayloadDataOperation;
  } else if (cmd === 'a6') {
    // 读取事件信息包上行配置
    const type = getDecimalStringWithHex(content, 0, 2);
    const retransmissionTimes = getDecimalStringWithHex(content, 2, 2);
    result = { type, retransmissionTimes };
    operationID = TaskOperationID.mk_sm_taskReadEventPayloadDataOperation;
  }

  return dataParserGetDataSuccess(result, operationID);
}

function parseCustomConfigData(content: string, cmd: string): TaskParseResult {
  let operationID = TaskOperationID.mk_sm_defaultTaskOperationID;
  const success = content === '01';

  if (cmd === '01') {
    // 预留
  } else if (cmd === '10') {
    // 关机
    operationID = TaskOperationID.mk_sm_taskPowerOffOperation;
  } else if (cmd === '11') {
    // 配置LoRaWAN 入网
    operationID = TaskOperationID.mk_sm_taskRestartDeviceOperation;
  } else if (cmd === '12') {
    // 恢复出厂设置
    operationID = TaskOperationID.mk_sm_taskFactoryResetOperation;
  } else if (cmd === '13') {
    // 配置时间戳
    operationID = TaskOperationID.mk_sm_taskConfigDeviceTimeOperation;
  } else if (cmd === '14') {
    // 配置时区
    operationID = TaskOperationID.mk_sm_taskConfigTimeZoneOperation;
  } else if (cmd === '1b') {
    // 配置关机信息上报状态
    operationID = TaskOperationID.mk_sm_taskConfigShutdownPayloadStatusOperation;
  } else if (cmd === '1c') {
    // 配置低电触发心跳开关状态
    operationID = TaskOperationID.mk_sm_taskConfigLowPowerPayloadStatusOperation;
  } else if (cmd === '1d') {
    // 配置设备心跳间隔
    operationID = TaskOperationID.mk_sm_taskConfigHeartbeatIntervalOperation;
  } else if (cmd === '1e') {
    // 配置停车检测包上报类型
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionPackageOperation;
  } else if (cmd === '1f') {
    // 配置蓝牙定位超时时间
    operationID = TaskOperationID.mk_sm_taskConfigBlePositioningTimeoutOperation;
  } else if (cmd === '20') {
    // 配置蓝牙定位mac数量
    operationID = TaskOperationID.mk_sm_taskConfigBlePositioningNumberOfMacOperation;
  } else if (cmd === '30') {
    // 配置是否需要连接密码
    operationID = TaskOperationID.mk_sm_taskConfigNeedPasswordOperation;
  } else if (cmd === '31') {
    // 配置连接密码
    operationID = TaskOperationID.mk_sm_taskConfigPasswordOperation;
  } else if (cmd === '32') {
    // 配置蓝牙广播超时时间
    operationID = TaskOperationID.mk_sm_taskConfigBroadcastTimeoutOperation;
  } else if (cmd === '33') {
    // 配置蓝牙TX Power
    operationID = TaskOperationID.mk_sm_taskConfigTxPowerOperation;
  } else if (cmd === '34') {
    // 配置蓝牙广播名称
    operationID = TaskOperationID.mk_sm_taskConfigDeviceNameOperation;
  } else if (cmd === '35') {
    // 配置蓝牙广播间隔
    operationID = TaskOperationID.mk_sm_taskConfigAdvIntervalOperation;
  } else if (cmd === '3a') {
    // 无车校准
    operationID = TaskOperationID.mk_sm_taskNoParkingCalibrationOperation;
  } else if (cmd === '3d') {
    // 读取触发停车检测次数
    operationID = TaskOperationID.mk_sm_taskReadParkingDetectionTimesOperation;
  } else if (cmd === '3f') {
    // 配置停车检测灵敏度
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionSensitivityOperation;
  } else if (cmd === '40') {
    // 设置停车检测模式
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionAlogorithmsOperation;
  } else if (cmd === '41') {
    // 配置停车检测周期
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionCycleOperation;
  } else if (cmd === '42') {
    // 配置停车检测确认周期
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionConfirmationDurationOperation;
  } else if (cmd === '43') {
    // 配置停车检测阈值
    operationID = TaskOperationID.mk_sm_taskConfigParkingDetectionThresholdOperation;
  } else if (cmd === '44') {
    // 设置车位类型
    operationID = TaskOperationID.mk_sm_taskConfigParkingSlotTypeOperation;
  } else if (cmd === '45') {
    // 配置自校准功能开关
    operationID = TaskOperationID.mk_sm_taskConfigSelfCalibrationSwitchOperation;
  } else if (cmd === '46') {
    // 配置自校准触发值
    operationID = TaskOperationID.mk_sm_taskConfigSelfCalibrationTriggerValueOperation;
  } else if (cmd === '47') {
    // 配置自校准延时采样时间
    operationID = TaskOperationID.mk_sm_taskConfigSelfCalibrationDelayTimeOperation;
  } else if (cmd === '49') {
    // 配置从机日志开关
    operationID = TaskOperationID.mk_sm_taskConfigParkingSystemLogsOperation;
  } else if (cmd === '51') {
    // 配置rssi过滤规则
    operationID = TaskOperationID.mk_sm_taskConfigRssiFilterValueOperation;
  } else if (cmd === '52') {
    // 配置广播内容过滤逻辑
    operationID = TaskOperationID.mk_sm_taskConfigFilterRelationshipOperation;
  } else if (cmd === '53') {
    // 配置精准过滤MAC开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByMacPreciseMatchOperation;
  } else if (cmd === '54') {
    // 配置反向过滤MAC开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByMacReverseFilterOperation;
  } else if (cmd === '55') {
    // 配置MAC过滤规则
    operationID = TaskOperationID.mk_sm_taskConfigFilterMACAddressListOperation;
  } else if (cmd === '56') {
    // 配置精准过滤Adv Name开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByAdvNamePreciseMatchOperation;
  } else if (cmd === '57') {
    // 配置反向过滤Adv Name开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByAdvNameReverseFilterOperation;
  } else if (cmd === '5a') {
    // 配置iBeacon类型过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBeaconStatusOperation;
  } else if (cmd === '5b') {
    // 配置iBeacon类型过滤Major范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBeaconMajorOperation;
  } else if (cmd === '5c') {
    // 配置iBeacon类型过滤Minor范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBeaconMinorOperation;
  } else if (cmd === '5d') {
    // 配置iBeacon类型过滤UUID
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBeaconUUIDOperation;
  } else if (cmd === '5e') {
    // 配置UID类型过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByUIDStatusOperation;
  } else if (cmd === '5f') {
    // 配置UID类型过滤Namespace ID
    operationID = TaskOperationID.mk_sm_taskConfigFilterByUIDNamespaceIDOperation;
  } else if (cmd === '60') {
    // 配置UID类型过滤Instace ID
    operationID = TaskOperationID.mk_sm_taskConfigFilterByUIDInstanceIDOperation;
  } else if (cmd === '61') {
    // 配置URL类型过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByURLStatusOperation;
  } else if (cmd === '62') {
    // 配置URL类型过滤的内容
    operationID = TaskOperationID.mk_sm_taskConfigFilterByURLContentOperation;
  } else if (cmd === '63') {
    // 配置TLM类型开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByTLMStatusOperation;
  } else if (cmd === '64') {
    // 配置TLM过滤数据类型
    operationID = TaskOperationID.mk_sm_taskConfigFilterByTLMVersionOperation;
  } else if (cmd === '65') {
    // 配置BXP-iBeacon类型过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconStatusOperation;
  } else if (cmd === '66') {
    // 配置BXP-iBeacon类型过滤Major范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMajorOperation;
  } else if (cmd === '67') {
    // 配置BXP-iBeacon类型过滤Minor范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMinorOperation;
  } else if (cmd === '68') {
    // 配置BXP-iBeacon类型过滤UUID
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconUUIDOperation;
  } else if (cmd === '69') {
    // 配置BXP-DeviceInfo过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPDeviceInfoStatusOperation;
  } else if (cmd === '6a') {
    // 配置BeaconX Pro-ACC设备过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigBXPAccFilterStatusOperation;
  } else if (cmd === '6b') {
    // 配置BeaconX Pro-TH设备过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigBXPTHFilterStatusOperation;
  } else if (cmd === '6c') {
    // 配置BXP-Button过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPButtonStatusOperation;
  } else if (cmd === '6d') {
    // 配置BXP-Button类型过滤内容
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPButtonAlarmStatusOperation;
  } else if (cmd === '6e') {
    // 配置BXP-TagID类型过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByBXPTagIDStatusOperation;
  } else if (cmd === '6f') {
    // 配置BXP-TagID类型精准过滤Tag-ID开关
    operationID = TaskOperationID.mk_sm_taskConfigPreciseMatchTagIDStatusOperation;
  } else if (cmd === '70') {
    // 配置BXP-TagID类型反向过滤Tag-ID开关
    operationID = TaskOperationID.mk_sm_taskConfigReverseFilterTagIDStatusOperation;
  } else if (cmd === '71') {
    // 配置BXP-TagID过滤规则
    operationID = TaskOperationID.mk_sm_taskConfigFilterBXPTagIDListOperation;
  } else if (cmd === '72') {
    // 配置PIR设备过滤开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirStatusOperation;
  } else if (cmd === '73') {
    // 配置PIR设备过滤sensor_detection_status
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirDetectionStatusOperation;
  } else if (cmd === '74') {
    // 配置PIR设备过滤sensor_sensitivity
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirSensorSensitivityOperation;
  } else if (cmd === '75') {
    // 配置PIR设备过滤door_status
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirDoorStatusOperation;
  } else if (cmd === '76') {
    // 配置PIR设备过滤delay_response_status
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirDelayResponseStatusOperation;
  } else if (cmd === '77') {
    // 配置PIR设备Major过滤范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirMajorOperation;
  } else if (cmd === '78') {
    // 配置PIR设备Minor过滤范围
    operationID = TaskOperationID.mk_sm_taskConfigFilterByPirMinorOperation;
  } else if (cmd === '79') {
    // 配置Other过滤关系开关
    operationID = TaskOperationID.mk_sm_taskConfigFilterByOtherStatusOperation;
  } else if (cmd === '7a') {
    // 配置Other过滤条件逻辑关系
    operationID = TaskOperationID.mk_sm_taskConfigFilterByOtherRelationshipOperation;
  } else if (cmd === '7b') {
    // 配置Other过滤条件列表
    operationID = TaskOperationID.mk_sm_taskConfigFilterByOtherConditionsOperation;
  } else if (cmd === '91') {
    // 配置LoRaWAN频段
    operationID = TaskOperationID.mk_sm_taskConfigRegionOperation;
  } else if (cmd === '92') {
    // 配置LoRaWAN入网类型
    operationID = TaskOperationID.mk_sm_taskConfigModemOperation;
  } else if (cmd === '93') {
    // 配置LoRaWAN DEVEUI
    operationID = TaskOperationID.mk_sm_taskConfigDEVEUIOperation;
  } else if (cmd === '94') {
    // 配置LoRaWAN APPEUI
    operationID = TaskOperationID.mk_sm_taskConfigAPPEUIOperation;
  } else if (cmd === '95') {
    // 配置LoRaWAN APPKEY
    operationID = TaskOperationID.mk_sm_taskConfigAPPKEYOperation;
  } else if (cmd === '96') {
    // 配置LoRaWAN DEVADDR
    operationID = TaskOperationID.mk_sm_taskConfigDEVADDROperation;
  } else if (cmd === '97') {
    // 配置LoRaWAN APPSKEY
    operationID = TaskOperationID.mk_sm_taskConfigAPPSKEYOperation;
  } else if (cmd === '98') {
    // 配置LoRaWAN nwkSkey
    operationID = TaskOperationID.mk_sm_taskConfigNWKSKEYOperation;
  } else if (cmd === '99') {
    // 配置LoRaWAN CH
    operationID = TaskOperationID.mk_sm_taskConfigCHValueOperation;
  } else if (cmd === '9a') {
    // 配置LoRaWAN DR
    operationID = TaskOperationID.mk_sm_taskConfigDRValueOperation;
  } else if (cmd === '9b') {
    // 配置LoRaWAN 数据发送策略
    operationID = TaskOperationID.mk_sm_taskConfigUplinkStrategyOperation;
  } else if (cmd === '9c') {
    // 配置LoRaWAN duty cycle
    operationID = TaskOperationID.mk_sm_taskConfigDutyCycleStatusOperation;
  } else if (cmd === '9d') {
    // 配置ADR_ACK_LIMIT
    operationID = TaskOperationID.mk_sm_taskConfigLorawanADRACKLimitOperation;
  } else if (cmd === '9e') {
    // 配置ADR_ACK_DELAY
    operationID = TaskOperationID.mk_sm_taskConfigLorawanADRACKDelayOperation;
  } else if (cmd === '9f') {
    // 配置LoRaWAN devtime指令同步间隔
    operationID = TaskOperationID.mk_sm_taskConfigTimeSyncIntervalOperation;
  } else if (cmd === 'a0') {
    // 配置LoRaWAN LinkCheckReq指令间隔
    operationID = TaskOperationID.mk_sm_taskConfigNetworkCheckIntervalOperation;
  } else if (cmd === 'a1') {
    // 配置心跳数据包上行参数
    operationID = TaskOperationID.mk_sm_taskConfigHeartbeatPayloadOperation;
  } else if (cmd === 'a2') {
    // 配置车位信息包上行
    operationID = TaskOperationID.mk_sm_taskConfigParkingInfoPayloadOperation;
  } else if (cmd === 'a3') {
    // 配置车位Beacon信息包上行参数
    operationID = TaskOperationID.mk_sm_taskConfigBeaconPayloadOperation;
  } else if (cmd === 'a4') {
    // 配置低电状态数据包上行参数
    operationID = TaskOperationID.mk_sm_taskConfigLowPowerPayloadOperation;
  } else if (cmd === 'a5') {
    // 配置关机信息包上行参数
    operationID = TaskOperationID.mk_sm_taskConfigShutDownPayloadOperation;
  } else if (cmd === 'a6') {
    // 配置事件信息包上行参数
    operationID = TaskOperationID.mk_sm_taskConfigEventPayloadOperation;
  } else if (cmd === 'b0') {
    // 触发从机固件升级
    operationID = TaskOperationID.mk_sm_taskSlaveStartUpdateOperation;
  } else if (cmd === 'b1') {
    // 从机固件数据包
    operationID = TaskOperationID.mk_sm_taskSendSlaveUpdateFileDataOperation;
  }

  return dataParserGetDataSuccess({ success }, operationID);
}

export function parseReadDataWithCharacteristic(
  uuid: string,
  data: Uint8Array,
): TaskParseResult {
  const normalized = normalizeUuid(uuid);
  if (normalized === '2A24') {
    const modeID = utf8StringFromData(data, 0);
    return dataParserGetDataSuccess(
      { modeID },
      TaskOperationID.mk_sm_taskReadDeviceModelOperation,
    );
  }
  if (normalized === '2A26') {
    const firmware = utf8StringFromData(data, 0);
    return dataParserGetDataSuccess(
      { firmware },
      TaskOperationID.mk_sm_taskReadFirmwareOperation,
    );
  }
  if (normalized === '2A27') {
    const hardware = utf8StringFromData(data, 0);
    return dataParserGetDataSuccess(
      { hardware },
      TaskOperationID.mk_sm_taskReadHardwareOperation,
    );
  }
  if (normalized === '2A28') {
    const software = utf8StringFromData(data, 0);
    return dataParserGetDataSuccess(
      { software },
      TaskOperationID.mk_sm_taskReadSoftwareOperation,
    );
  }
  if (normalized === '2A29') {
    const manufacturer = utf8StringFromData(data, 0);
    return dataParserGetDataSuccess(
      { manufacturer },
      TaskOperationID.mk_sm_taskReadManufacturerOperation,
    );
  }
  if (normalized === 'AA00') {
    const hexContent = hexStringFromData(data);
    let state = '';
    if (hexContent.length >= 10 && hexContent.startsWith('ed01')) {
      state = hexContent.substring(8, 10);
    }
    return dataParserGetDataSuccess(
      { state },
      TaskOperationID.mk_sm_connectPasswordOperation,
    );
  }
  if (normalized === 'AA02') {
    return parseCustomData(data);
  }
  return {};
}

export function parseWriteDataWithCharacteristic(
  _uuid: string,
  _data: Uint8Array,
): TaskParseResult {
  return {};
}