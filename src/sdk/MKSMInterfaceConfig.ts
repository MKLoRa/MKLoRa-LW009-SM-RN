/**
 * MKSMInterface+MKSMConfig — full write/config API (aligned with iOS SDK)
 */
import MKSMCentralManager from "./MKSMCentralManager";
import {TaskOperationID} from './TaskOperationID';
import {fetchHexValue, hexStringFromSignedNumber} from '../utils/BleHexUtils';
import {FilterByOther, LoRaWanRegion, TxPower} from './MKSMSDKDefines';
import {
  type BLEFilterRawData,
  type FailedBlock,
  type SucBlock,
  buildAsciiContentCommand,
  buildFilterMacListCommand,
  buildFilterOtherConditionsCommand,
  buildFilterTagOrTofListCommand,
  buildHexFieldCommand,
  buildVariableHexCommand,
  configBool,
  configData,
  configPayloadMessageType,
  fetchTxPower,
  lorawanRegionString,
  paramsError,
  parseOtherRelationshipToCmd,
  passwordToHex,
  sendChunkedAdvNameList,
  isAsciiString,
  buildAsciiNameCommand,
} from './MKSMConfigSupport';

const central = () => MKSMCentralManager.shared();

export const MKSMInterfaceConfig = {
  // ==================== System ====================
  powerOffWithSucBlock(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskPowerOffOperation, 'ed011000', suc, failed);
  },
  restartDeviceWithSucBlock(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskRestartDeviceOperation, 'ed011100', suc, failed);
  },
  factoryResetWithSucBlock(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskFactoryResetOperation, 'ed011200', suc, failed);
  },
  configDeviceTime(timestamp: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigDeviceTimeOperation, `ed011304${fetchHexValue(timestamp, 4)}`, suc, failed);
  },
  configTimeZone(timeZone: number, suc?: SucBlock, failed?: FailedBlock) {
    if (timeZone < -24 || timeZone > 28) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigTimeZoneOperation, `ed011401${hexStringFromSignedNumber(timeZone)}`, suc, failed);
  },
  configShutdownPayloadStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigShutdownPayloadStatusOperation, isOn, 'ed011b0101', 'ed011b0100', suc, failed);
  },
  configLowPowerPayloadStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigLowPowerPayloadStatusOperation, isOn, 'ed011c0101', 'ed011c0100', suc, failed);
  },
  configHeartbeatInterval(interval: number, suc?: SucBlock, failed?: FailedBlock) {
    if (interval < 1 || interval > 14400) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigHeartbeatIntervalOperation, `ed011d02${fetchHexValue(interval, 2)}`, suc, failed);
  },
  configParkingDetectionPackage(parkingStatus: boolean, beaconStatus: boolean, suc?: SucBlock, failed?: FailedBlock) {
    if (!parkingStatus && !beaconStatus) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionPackageOperation, `ed011e02${parkingStatus ? '01' : '00'}${beaconStatus ? '01' : '00'}`, suc, failed);
  },
  configBlePositioningTimeout(timeout: number, suc?: SucBlock, failed?: FailedBlock) {
    if (timeout < 1 || timeout > 10) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigBlePositioningTimeoutOperation, `ed011f01${fetchHexValue(timeout, 1)}`, suc, failed);
  },
  configBlePositioningNumberOfMac(number: number, suc?: SucBlock, failed?: FailedBlock) {
    if (number < 1 || number > 15) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigBlePositioningNumberOfMacOperation, `ed012001${fetchHexValue(number, 1)}`, suc, failed);
  },

  // ==================== Bluetooth ====================
  configNeedPassword(need: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigNeedPasswordOperation, need, 'ed01300101', 'ed01300100', suc, failed);
  },
  configPassword(password: string, suc?: SucBlock, failed?: FailedBlock) {
    if (password.length !== 8) { paramsError(failed); return; }
    let commandData = '';
    for (let i = 0; i < password.length; i++) {
      commandData += fetchHexValue(password.charCodeAt(i), 1);
    }
    configData(TaskOperationID.mk_sm_taskConfigPasswordOperation, `ed013108${commandData}`, suc, failed);
  },
  configBroadcastTimeout(timeout: number, suc?: SucBlock, failed?: FailedBlock) {
    if (timeout < 1 || timeout > 60) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigBroadcastTimeoutOperation, `ed013201${fetchHexValue(timeout, 1)}`, suc, failed);
  },
  configTxPower(txPower: TxPower, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigTxPowerOperation, `ed013301${fetchTxPower(txPower)}`, suc, failed);
  },
  configDeviceName(deviceName: string, suc?: SucBlock, failed?: FailedBlock) {
    if (typeof deviceName !== 'string' || deviceName.length > 16) { paramsError(failed); return; }
    let tempString = '';
    for (let i = 0; i < deviceName.length; i++) {
      tempString += fetchHexValue(deviceName.charCodeAt(i), 1);
    }
    let lenString = deviceName.length.toString(16);
    if (lenString.length === 1) { lenString = '0' + lenString; }
    configData(TaskOperationID.mk_sm_taskConfigDeviceNameOperation, `ed0134${lenString}${tempString}`, suc, failed);
  },
  configAdvInterval(interval: number, suc?: SucBlock, failed?: FailedBlock) {
    if (interval < 1 || interval > 100) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigAdvIntervalOperation, `ed013501${fetchHexValue(interval, 1)}`, suc, failed);
  },
  // 对齐 iOS: sm_configBeaconModeStatus
  configBeaconModeStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigBeaconModeStatusOperation, isOn, 'ed01200101', 'ed01200100', suc, failed);
  },
  // 对齐 iOS: sm_configDeviceConnectable
  configDeviceConnectable(connectable: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigDeviceConnectableOperation, connectable, 'ed01220101', 'ed01220100', suc, failed);
  },

  // ==================== Parking Detection ====================
  noParkingCalibrationWithSucBlock(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskNoParkingCalibrationOperation, 'ed013a00', suc, failed);
  },
  readParkingDetectionTimesWithSucBlock(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskReadParkingDetectionTimesOperation, 'ed013d00', suc, failed);
  },
  configParkingDetectionSensitivity(sensitivity: number, suc?: SucBlock, failed?: FailedBlock) {
    if (sensitivity < 1 || sensitivity > 7) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionSensitivityOperation, `ed013f01${fetchHexValue(sensitivity, 1)}`, suc, failed);
  },
  configParkingDetectionAlogorithms(alogorithms: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionAlogorithmsOperation, `ed014001${fetchHexValue(alogorithms, 1)}`, suc, failed);
  },
  configParkingDetectionCycle(cycle: number, suc?: SucBlock, failed?: FailedBlock) {
    if (cycle < 1 || cycle > 60) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionCycleOperation, `ed014101${fetchHexValue(cycle, 1)}`, suc, failed);
  },
  configParkingDetectionConfirmationDuration(duration: number, suc?: SucBlock, failed?: FailedBlock) {
    if (duration < 1 || duration > 60) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionConfirmationDurationOperation, `ed014201${fetchHexValue(duration, 1)}`, suc, failed);
  },
  configParkingDetectionThreshold(xAxis: number, yAxis: number, zAxis: number, suc?: SucBlock, failed?: FailedBlock) {
    if (xAxis < 6 || xAxis > 19999 || yAxis < 6 || yAxis > 19999 || zAxis < 6 || zAxis > 19999) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionThresholdOperation, `ed014306${fetchHexValue(xAxis, 2)}${fetchHexValue(yAxis, 2)}${fetchHexValue(zAxis, 2)}`, suc, failed);
  },
  configParkingSlotType(type: number, suc?: SucBlock, failed?: FailedBlock) {
    if (type !== 0 && type !== 1) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingSlotTypeOperation, `ed014401${fetchHexValue(type, 1)}`, suc, failed);
  },
  configSelfCalibrationSwitch(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigSelfCalibrationSwitchOperation, isOn, 'ed01450101', 'ed01450100', suc, failed);
  },
  configSelfCalibrationTriggerValue(value: number, suc?: SucBlock, failed?: FailedBlock) {
    if (value < 600 || value > 6000) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigSelfCalibrationTriggerValueOperation, `ed014602${fetchHexValue(value, 2)}`, suc, failed);
  },
  configSelfCalibrationDelayTime(time: number, suc?: SucBlock, failed?: FailedBlock) {
    if (time < 30 || time > 240) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigSelfCalibrationDelayTimeOperation, `ed014701${fetchHexValue(time, 1)}`, suc, failed);
  },
  configParkingSystemLogs(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigParkingSystemLogsOperation, isOn, 'ed01490101', 'ed01490100', suc, failed);
  },

  // ==================== RSSI & Filter ====================
  configRssiFilterValue(rssi: number, suc?: SucBlock, failed?: FailedBlock) {
    if (rssi < -127 || rssi > 0) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigRssiFilterValueOperation, `ed015101${hexStringFromSignedNumber(rssi)}`, suc, failed);
  },
  configFilterRelationship(relationship: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterRelationshipOperation, `ed015201${fetchHexValue(relationship, 1)}`, suc, failed);
  },
  configFilterByMacPreciseMatch(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByMacPreciseMatchOperation, isOn, 'ed01530101', 'ed01530100', suc, failed);
  },
  configFilterByMacReverseFilter(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByMacReverseFilterOperation, isOn, 'ed01540101', 'ed01540100', suc, failed);
  },
  configFilterMACAddressList(macList: string[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterMacListCommand(macList);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterMACAddressListOperation, cmd, suc, failed);
  },
  configFilterByAdvNamePreciseMatch(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByAdvNamePreciseMatchOperation, isOn, 'ed01560101', 'ed01560100', suc, failed);
  },
  configFilterByAdvNameReverseFilter(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByAdvNameReverseFilterOperation, isOn, 'ed01570101', 'ed01570100', suc, failed);
  },
  configFilterAdvNameList(nameList: string[], suc?: SucBlock, failed?: FailedBlock) {
    const maxDataLen = 100;
    if (nameList.length > 10) { paramsError(failed); return; }
    if (!nameList || nameList.length === 0) {
      // 空列表: ee0158010000 (ee + 01(write) + 58(cmd) + 01(len) + 00(data))
      configData(TaskOperationID.mk_sm_taskConfigFilterAdvNameListOperation, 'ee0158010000', suc, failed);
      return;
    }
    let nameString = '';
    for (const name of nameList) {
      if (!name || name.length > 20 || !isAsciiString(name)) { paramsError(failed); return; }
      let nameAscii = '';
      for (let i = 0; i < name.length; i++) {
        nameAscii += fetchHexValue(name.charCodeAt(i), 1);
      }
      const tempLen = fetchHexValue(nameAscii.length / 2, 1);
      nameString += tempLen + nameAscii;
    }
    const totalLen = nameString.length / 2;
    const totalNum = Math.ceil(totalLen / maxDataLen);
    const payloadChunks: string[] = [];
    for (let i = 0; i < totalNum; i++) {
      const start = i * 2 * maxDataLen;
      const end = Math.min(start + 2 * maxDataLen, nameString.length);
      payloadChunks.push(nameString.substring(start, end));
    }
    const totalNumberHex = fetchHexValue(totalNum, 1);
    const writeCommands = payloadChunks.map((chunk, index) => {
      const indexHex = fetchHexValue(index, 1);
      const lenHex = fetchHexValue(chunk.length / 2, 1);
      return `ee0158${totalNumberHex}${indexHex}${lenHex}${chunk}`;
    });
    central().addChunkedConfigTask(
      TaskOperationID.mk_sm_taskConfigFilterAdvNameListOperation,
      writeCommands,
      (data) => {
        const result = data.result as {success?: boolean};
        if (result && result.success !== false) { suc?.(); } 
        else { failed?.(new Error('Set params failed')); }
      },
      failed,
    );
  },
  configFilterByBeaconStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByBeaconStatusOperation, isOn, 'ed015a0101', 'ed015a0100', suc, failed);
  },
  configFilterByBeaconMajorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconMajorOperation, `ed015b04${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },
  configFilterByBeaconMinorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconMinorOperation, `ed015c04${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },
  configFilterByBeaconUUID(uuid: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed015d', uuid, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconUUIDOperation, cmd, suc, failed);
  },

  // ==================== Eddystone ====================
  configFilterByUIDStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByUIDStatusOperation, isOn, 'ed015e0101', 'ed015e0100', suc, failed);
  },
  configFilterByUIDNamespaceID(namespaceID: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed015f', namespaceID, 10);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByUIDNamespaceIDOperation, cmd, suc, failed);
  },
  configFilterByUIDInstanceID(instanceID: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed0160', instanceID, 6);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByUIDInstanceIDOperation, cmd, suc, failed);
  },
  configFilterByURLStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByURLStatusOperation, isOn, 'ed01610101', 'ed01610100', suc, failed);
  },
  configFilterByURLContent(content: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildAsciiContentCommand('ed0162', content, 100);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByURLContentOperation, cmd, suc, failed);
  },
  configFilterByTLMStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByTLMStatusOperation, isOn, 'ed01630101', 'ed01630100', suc, failed);
  },
  configFilterByTLMVersion(version: number, suc?: SucBlock, failed?: FailedBlock) {
    let versionString = '00';
    if (version === 1) { versionString = '01'; }
    else if (version === 2) { versionString = '02'; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByTLMVersionOperation, `ed016401${versionString}`, suc, failed);
  },

  // ==================== BXP Devices ====================
  configFilterByBXPBeaconStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconStatusOperation, isOn, 'ed01650101', 'ed01650100', suc, failed);
  },
  configFilterByBXPBeaconMajorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMajorOperation, `ed016604${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },
  configFilterByBXPBeaconMinorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMinorOperation, `ed016704${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },
  configFilterByBXPBeaconUUID(uuid: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed0168', uuid, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconUUIDOperation, cmd, suc, failed);
  },
  configFilterByBXPDeviceInfoStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByBXPDeviceInfoStatusOperation, isOn, 'ed01690101', 'ed01690100', suc, failed);
  },
  configBXPAccFilterStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigBXPAccFilterStatusOperation, isOn, 'ed016a0101', 'ed016a0100', suc, failed);
  },
  configBXPTHFilterStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigBXPTHFilterStatusOperation, isOn, 'ed016b0101', 'ed016b0100', suc, failed);
  },
  configFilterByBXPButtonStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByBXPButtonStatusOperation, isOn, 'ed016c0101', 'ed016c0100', suc, failed);
  },
  configFilterByBXPButtonAlarmStatus(singlePress: boolean, doublePress: boolean, longPress: boolean, abnormalInactivity: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPButtonAlarmStatusOperation, `ed016d04${singlePress ? '01' : '00'}${doublePress ? '01' : '00'}${longPress ? '01' : '00'}${abnormalInactivity ? '01' : '00'}`, suc, failed);
  },
  configFilterByBXPTagIDStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByBXPTagIDStatusOperation, isOn, 'ed016e0101', 'ed016e0100', suc, failed);
  },
  configPreciseMatchTagIDStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigPreciseMatchTagIDStatusOperation, isOn, 'ed016f0101', 'ed016f0100', suc, failed);
  },
  configReverseFilterTagIDStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigReverseFilterTagIDStatusOperation, isOn, 'ed01700101', 'ed01700100', suc, failed);
  },
  configFilterBXPTagIDList(tagIDList: string[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterTagOrTofListCommand('ed0171', tagIDList, 12);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterBXPTagIDListOperation, cmd, suc, failed);
  },

  // ==================== PIR ====================
  configFilterByPirStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByPirStatusOperation, isOn, 'ed01720101', 'ed01720100', suc, failed);
  },
  configFilterByPirDetectionStatus(status: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirDetectionStatusOperation, `ed017301${fetchHexValue(status, 1)}`, suc, failed);
  },
  configFilterByPirSensorSensitivity(sensitivity: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirSensorSensitivityOperation, `ed017401${fetchHexValue(sensitivity, 1)}`, suc, failed);
  },
  configFilterByPirDoorStatus(status: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirDoorStatusOperation, `ed017501${fetchHexValue(status, 1)}`, suc, failed);
  },
  configFilterByPirDelayResponseStatus(status: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirDelayResponseStatusOperation, `ed017601${fetchHexValue(status, 1)}`, suc, failed);
  },
  configFilterByPirMajorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirMajorOperation, `ed017704${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },
  configFilterByPirMinorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirMinorOperation, `ed017804${fetchHexValue(minValue, 2)}${fetchHexValue(maxValue, 2)}`, suc, failed);
  },

  // ==================== Other ====================
  configFilterByOtherStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigFilterByOtherStatusOperation, isOn, 'ed01790101', 'ed01790100', suc, failed);
  },
  configFilterByOtherRelationship(relationship: FilterByOther, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByOtherRelationshipOperation, `ed017a01${parseOtherRelationshipToCmd(relationship)}`, suc, failed);
  },
  configFilterByOtherConditions(conditions: BLEFilterRawData[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterOtherConditionsCommand(conditions);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByOtherConditionsOperation, cmd, suc, failed);
  },

  // ==================== LoRaWAN ====================
  configRegion(region: LoRaWanRegion, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigRegionOperation, `ed019101${lorawanRegionString(region)}`, suc, failed);
  },
  configModem(deviceModem: number, suc?: SucBlock, failed?: FailedBlock) {
    if (deviceModem !== 1 && deviceModem !== 2) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigModemOperation, deviceModem === 1 ? 'ed01920101' : 'ed01920102', suc, failed);
  },
  configDEVEUI(devEUI: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019308', devEUI, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigDEVEUIOperation, cmd, suc, failed);
  },
  configAPPEUI(appEUI: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019408', appEUI, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigAPPEUIOperation, cmd, suc, failed);
  },
  configAPPKEY(appKey: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019510', appKey, 32);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigAPPKEYOperation, cmd, suc, failed);
  },
  configDEVADDR(devAddr: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019604', devAddr, 8);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigDEVADDROperation, cmd, suc, failed);
  },
  configAPPSKEY(appSkey: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019710', appSkey, 32);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigAPPSKEYOperation, cmd, suc, failed);
  },
  configNWKSKEY(nwkSkey: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildHexFieldCommand('ed019810', nwkSkey, 32);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigNWKSKEYOperation, cmd, suc, failed);
  },
  configCHL(chlValue: number, chhValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (chlValue < 0 || chlValue > 95 || chhValue < chlValue || chhValue > 95) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigCHValueOperation, `ed019902${fetchHexValue(chlValue, 1)}${fetchHexValue(chhValue, 1)}`, suc, failed);
  },
  configDR(drValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (drValue < 0 || drValue > 5) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigDRValueOperation, `ed019a01${fetchHexValue(drValue, 1)}`, suc, failed);
  },
  configUplinkStrategy(isOn: boolean, transmissions: number, drl: number, drh: number, suc?: SucBlock, failed?: FailedBlock) {
    if (!isOn && (drl < 0 || drl > 6 || drh < drl || drh > 6 || transmissions < 1 || transmissions > 2)) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigUplinkStrategyOperation, `ed019b04${isOn ? '01' : '00'}${fetchHexValue(transmissions, 1)}${fetchHexValue(drl, 1)}${fetchHexValue(drh, 1)}`, suc, failed);
  },
  configDutyCycleStatus(isOn: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.mk_sm_taskConfigDutyCycleStatusOperation, isOn, 'ed019c0101', 'ed019c0100', suc, failed);
  },
  configLorawanADRACKLimit(value: number, suc?: SucBlock, failed?: FailedBlock) {
    if (value < 1 || value > 255) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigLorawanADRACKLimitOperation, `ed019d01${fetchHexValue(value, 1)}`, suc, failed);
  },
  configLorawanADRACKDelay(value: number, suc?: SucBlock, failed?: FailedBlock) {
    if (value < 1 || value > 255) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigLorawanADRACKDelayOperation, `ed019e01${fetchHexValue(value, 1)}`, suc, failed);
  },
  configTimeSyncInterval(interval: number, suc?: SucBlock, failed?: FailedBlock) {
    if (interval < 0 || interval > 255) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigTimeSyncIntervalOperation, `ed019f01${fetchHexValue(interval, 1)}`, suc, failed);
  },
  configLorawanNetworkCheckInterval(interval: number, suc?: SucBlock, failed?: FailedBlock) {
    if (interval < 0 || interval > 255) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigNetworkCheckIntervalOperation, `ed01a001${fetchHexValue(interval, 1)}`, suc, failed);
  },
  configHeartbeatPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigHeartbeatPayloadOperation, 'ed01a102', type, times, suc, failed);
  },
  configParkingInfoPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigParkingInfoPayloadOperation, 'ed01a202', type, times, suc, failed);
  },
  configBeaconPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigBeaconPayloadOperation, 'ed01a302', type, times, suc, failed);
  },
  configLowPowerPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigLowPowerPayloadOperation, 'ed01a402', type, times, suc, failed);
  },
  configShutDownPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigShutDownPayloadOperation, 'ed01a502', type, times, suc, failed);
  },
  configEventPayloadWithMessageType(type: number, times: number, suc?: SucBlock, failed?: FailedBlock) {
    configPayloadMessageType(TaskOperationID.mk_sm_taskConfigEventPayloadOperation, 'ed01a602', type, times, suc, failed);
  },

  // ==================== Slave Firmware Update ====================
  slaveStartUpdateWithHardware(hardware: number, software: number, deviceModel: number, totalLength: number, crc: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskSlaveStartUpdateOperation, `ed01b00b${fetchHexValue(hardware, 1)}${fetchHexValue(software, 1)}${fetchHexValue(deviceModel, 1)}${fetchHexValue(totalLength, 4)}${fetchHexValue(crc, 4)}`, suc, failed);
  },
  sendSlaveUpdateFileData(fileData: string, suc?: SucBlock, failed?: FailedBlock) {
    if (!fileData || fileData.length % 2 !== 0 || fileData.length > 256) { paramsError(failed); return; }
    const byteLen = fileData.length / 2;
    configData(TaskOperationID.mk_sm_taskSendSlaveUpdateFileDataOperation, `ed01b1${fetchHexValue(byteLen, 1)}${fileData}`, suc, failed);
  },
};

export default MKSMInterfaceConfig;
export {passwordToHex} from './MKSMConfigSupport';