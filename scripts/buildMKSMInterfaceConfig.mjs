/**
 * Builds src/sdk/MKSMInterfaceConfig.ts from iOS MKSMInterface+MKSMConfig.m
 */
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const objcPath =
  '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMInterface+MKSMConfig.m';
const outPath = path.join(__dirname, '../src/sdk/MKSMInterfaceConfig.ts');

const src = fs.readFileSync(objcPath, 'utf8');
const body = src.split('#pragma mark - private method')[0];
const chunks = body.split(/\+ \(void\)sm_/).slice(1);

const SKIP = new Set([
  'configFilterAdvNameList',
  'configFilterByURLContent',
]);

const HANDLED = new Set([
  ...SKIP,
  'configDeviceTime',
  'configTimeZone',
  'configHeartbeatInterval',
  'configPassword',
  'configDeviceName',
  'configTxPower',
  'configParkingDetectionPackage',
  'configRssiFilterValue',
  'configFilterMACAddressList',
  'configFilterByBeaconUUID',
  'configFilterByUIDNamespaceID',
  'configFilterByUIDInstanceID',
  'configFilterByBXPBeaconUUID',
  'configFilterBXPTagIDList',
  'configFilterByOtherConditions',
  'configFilterByOtherRelationship',
  'configRegion',
  'configModem',
  'configDEVEUI',
  'configAPPEUI',
  'configAPPKEY',
  'configDEVADDR',
  'configAPPSKEY',
  'configNWKSKEY',
  'configCHL',
  'configUplinkStrategy',
  'configFilterByBeaconMajorWithMinValue',
  'configFilterByBeaconMinorWithMinValue',
  'configFilterByBXPBeaconMajorWithMinValue',
  'configFilterByBXPBeaconMinorWithMinValue',
  'configFilterByPirMajorWithMinValue',
  'configFilterByPirMinorWithMinValue',
  'configFilterByBXPButtonAlarmStatus',
  'configFilterByTLMVersion',
  'configHeartbeatPayloadWithMessageType',
  'configParkingInfoPayloadWithMessageType',
  'configBeaconPayloadWithMessageType',
  'configLowPowerPayloadWithMessageType',
  'configShutDownPayloadWithMessageType',
  'configEventPayloadWithMessageType',
]);

function tsName(n) {
  if (n === 'powerOff' || n === 'restartDevice' || n === 'factoryReset' || n === 'batteryReset') {
    return n;
  }
  return n.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

const auto = [];
for (const chunk of chunks) {
  const m = chunk.match(/^(\w+)/);
  if (!m) continue;
  const name = m[1];
  if (HANDLED.has(name) || SKIP.has(name)) continue;
  const task = chunk.match(/configDataWithTaskID:(mk_sm_\w+)/)?.[1];
  if (!task) continue;
  const bool =
    chunk.match(/commandString = \(isOn \? @"([^"]+)" : @"([^"]+)"\)/) ||
    chunk.match(/commandString = \(need \? @"([^"]+)" : @"([^"]+)"\)/);
  const stat = chunk.match(/commandString = @"([^"]+)"/);
  const prefix = chunk.match(
    /commandString = \[@"(ed01[^"]+)" stringByAppendingString:/,
  );
  const prefixFmt = chunk.match(
    /commandString = \[NSString stringWithFormat:@"%@%@",@"(ed01[^"]+)",/,
  );
  if (bool) {
    auto.push({name, ts: tsName(name), task, bool});
  } else if (stat && !chunk.includes('stringByAppendingString') && !prefixFmt) {
    auto.push({name, ts: tsName(name), task, stat: stat[1]});
  } else if (prefix || prefixFmt) {
    const pre = prefix?.[1] || prefixFmt?.[1];
    const byteMatch = chunk.match(/fetchHexValue:(\w+) byteLen:(\d+)/);
    const signedMatch = chunk.match(/hexStringFromSignedNumber:(\w+)/);
    const strategyMatch = chunk.match(/fetchPositioningStrategyCommand:(\w+)/);
    auto.push({
      name,
      ts: tsName(name),
      task,
      prefix: pre,
      param: byteMatch?.[1] || signedMatch?.[1] || strategyMatch?.[1],
      byteLen: byteMatch?.[2],
      signed: !!signedMatch,
      strategy: !!strategyMatch,
      validation: chunk.match(/if \(([^)]+)\)/)?.[1],
    });
  }
}

const header = `/**
 * MKSMInterface+MKSMConfig — full write/config API (aligned with iOS SDK)
 */

import {TaskOperationID} from './TaskOperationID';
import {fetchHexValue, hexStringFromSignedNumber} from '../utils/BleHexUtils';
import {FilterByOther, LoRaWanRegion, TxPower} from './MKSMSDKDefines';
import {
  type BLEFilterRawData,
  type FailedBlock,
  type SucBlock,
  buildAsciiContentCommand,
  buildAsciiNameCommand,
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
} from './MKSMConfigSupport';

`;

const manual = `
export const MKSMInterfaceConfig = {
  configDeviceTime(timestamp: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigDeviceTimeOperation, \`ed011004\${fetchHexValue(timestamp, 4)}\`, suc, failed);
  },
  configTimeZone(timeZone: number, suc?: SucBlock, failed?: FailedBlock) {
    if (timeZone < -24 || timeZone > 28) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigTimeZoneOperation, \`ed011401\${hexStringFromSignedNumber(timeZone)}\`, suc, failed);
  },
  configHeartbeatInterval(interval: number, suc?: SucBlock, failed?: FailedBlock) {
    if (interval < 1 || interval > 14400) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigHeartbeatIntervalOperation, \`ed011d02\${fetchHexValue(interval, 2)}\`, suc, failed);
  },
  configPassword(password: string, suc?: SucBlock, failed?: FailedBlock) {
    if (password.length !== 8) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigPasswordOperation, \`ed01020108\${passwordToHex(password)}\`, suc, failed);
  },
  configDeviceName(deviceName: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildAsciiNameCommand('ed010206', deviceName);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigDeviceNameOperation, cmd, suc, failed);
  },
  configTxPower(txPower: TxPower, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigTxPowerOperation, \`ed01020501\${fetchTxPower(txPower)}\`, suc, failed);
  },
  configParkingDetectionPackage(parkingStatus: boolean, beaconStatus: boolean, suc?: SucBlock, failed?: FailedBlock) {
    if (!parkingStatus && !beaconStatus) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigParkingDetectionPackageOperation, \`ed011e02\${parkingStatus ? '01' : '00'}\${beaconStatus ? '01' : '00'}\`, suc, failed);
  },
  configRssiFilterValue(rssi: number, suc?: SucBlock, failed?: FailedBlock) {
    if (rssi < -127 || rssi > 0) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigRssiFilterValueOperation, \`ed015101\${hexStringFromSignedNumber(rssi)}\`, suc, failed);
  },
  configFilterMACAddressList(macList: string[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterMacListCommand(macList);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterMACAddressListOperation, cmd, suc, failed);
  },
  configFilterAdvNameList(nameList: string[], suc?: SucBlock, failed?: FailedBlock) {
    sendChunkedAdvNameList(nameList, suc, failed);
  },
  configFilterByBeaconUUID(uuid: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed010423', uuid, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconUUIDOperation, cmd, suc, failed);
  },
  configFilterByUIDNamespaceID(namespaceID: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed010429', namespaceID, 10);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByUIDNamespaceIDOperation, cmd, suc, failed);
  },
  configFilterByUIDInstanceID(instanceID: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed01042a', instanceID, 6);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByUIDInstanceIDOperation, cmd, suc, failed);
  },
  configFilterByURLContent(content: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildAsciiContentCommand('ed010431', content, 100);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByURLContentOperation, cmd, suc, failed);
  },
  configFilterByBXPBeaconUUID(uuid: string, suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildVariableHexCommand('ed010443', uuid, 16);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconUUIDOperation, cmd, suc, failed);
  },
  configFilterBXPTagIDList(tagIDList: string[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterTagOrTofListCommand('ed010473', tagIDList, 12);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterBXPTagIDListOperation, cmd, suc, failed);
  },
  configFilterByOtherRelationship(relationship: FilterByOther, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByOtherRelationshipOperation, \`ed0104f901\${parseOtherRelationshipToCmd(relationship)}\`, suc, failed);
  },
  configFilterByOtherConditions(conditions: BLEFilterRawData[], suc?: SucBlock, failed?: FailedBlock) {
    const cmd = buildFilterOtherConditionsCommand(conditions);
    if (!cmd) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByOtherConditionsOperation, cmd, suc, failed);
  },
  configRegion(region: LoRaWanRegion, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigRegionOperation, \`ed019101\${lorawanRegionString(region)}\`, suc, failed);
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
    configData(TaskOperationID.mk_sm_taskConfigCHValueOperation, \`ed019902\${fetchHexValue(chlValue, 1)}\${fetchHexValue(chhValue, 1)}\`, suc, failed);
  },
  configUplinkStrategy(isOn: boolean, transmissions: number, drl: number, drh: number, suc?: SucBlock, failed?: FailedBlock) {
    if (!isOn && (drl < 0 || drl > 6 || drh < drl || drh > 6 || transmissions < 1 || transmissions > 2)) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigUplinkStrategyOperation, \`ed019b04\${isOn ? '01' : '00'}\${fetchHexValue(transmissions, 1)}\${fetchHexValue(drl, 1)}\${fetchHexValue(drh, 1)}\`, suc, failed);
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
  configFilterByBXPButtonAlarmStatus(singlePress: boolean, doublePress: boolean, longPress: boolean, abnormalInactivity: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPButtonAlarmStatusOperation, \`ed01046904\${singlePress ? '01' : '00'}\${doublePress ? '01' : '00'}\${longPress ? '01' : '00'}\${abnormalInactivity ? '01' : '00'}\`, suc, failed);
  },
  configFilterByBeaconMajorWithMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconMajorOperation, \`ed01042104\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByBeaconMinorWithMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBeaconMinorOperation, \`ed01042204\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByBXPBeaconMajorWithMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMajorOperation, \`ed01044104\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByBXPBeaconMinorWithMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMinorOperation, \`ed01044204\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByPirMajorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirMajorOperation, \`ed01048504\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByPirMinorMinValue(minValue: number, maxValue: number, suc?: SucBlock, failed?: FailedBlock) {
    if (minValue < 0 || minValue > 65535 || maxValue < minValue || maxValue > 65535) { paramsError(failed); return; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByPirMinorOperation, \`ed01048604\${fetchHexValue(minValue, 2)}\${fetchHexValue(maxValue, 2)}\`, suc, failed);
  },
  configFilterByTLMVersion(version: number, suc?: SucBlock, failed?: FailedBlock) {
    let versionString = '00';
    if (version === 1) { versionString = '01'; }
    else if (version === 2) { versionString = '02'; }
    configData(TaskOperationID.mk_sm_taskConfigFilterByTLMVersionOperation, \`ed01043901\${versionString}\`, suc, failed);
  },
`;

let autoCode = '';
for (const a of auto) {
  if (a.bool) {
    const param = a.name === 'configNeedPassword' ? 'need' : 'isOn';
    autoCode += `  ${a.ts}(${param}: boolean, suc?: SucBlock, failed?: FailedBlock) {
    configBool(TaskOperationID.${a.task}, ${param}, '${a.bool[1]}', '${a.bool[2]}', suc, failed);
  },
`;
  } else if (a.stat) {
    autoCode += `  ${a.ts}(suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.${a.task}, '${a.stat}', suc, failed);
  },
`;
  } else if (a.prefix && a.strategy) {
    autoCode += `  ${a.ts}(strategy: PositioningStrategy, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.${a.task}, \`${a.prefix}\${fetchPositioningStrategyCommand(strategy)}\`, suc, failed);
  },
`;
  } else if (a.prefix && a.signed) {
    autoCode += `  ${a.ts}(value: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.${a.task}, \`${a.prefix}\${hexStringFromSignedNumber(value)}\`, suc, failed);
  },
`;
  } else if (a.prefix && a.param && a.byteLen) {
    const param = a.param;
    autoCode += `  ${a.ts}(${param}: number, suc?: SucBlock, failed?: FailedBlock) {
    configData(TaskOperationID.${a.task}, \`${a.prefix}\${fetchHexValue(${param}, ${a.byteLen})}\`, suc, failed);
  },
`;
  }
}

const footer = `
};

export default MKSMInterfaceConfig;
export {passwordToHex} from './MKSMConfigSupport';
`;

fs.writeFileSync(outPath, header + manual + autoCode + footer);
console.log(`Built ${outPath}: ${auto.length} auto + manual methods`);
