import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import {FilterByOther} from '../sdk/MKSMSDKDefines';
import type {BLEFilterRawData} from '../sdk/MKSMConfigSupport';
import {
  apiErrorMessage,
  configPromise,
  readPromise,
  waitForBleIdle,
  waitForBleReady,
} from './mksmApi';
import type {
  BeaconFilterState,
  BxpButtonFilterState,
  BxpTagFilterState,
  FilterTypeStatus,
  OtherFilterState,
  PirFilterState,
  TlmFilterState,
  UidFilterState,
  UrlFilterState,
} from './filterRawDataModel';
import {
  otherConditionsToBle,
  relationshipFromPicker,
  SAVE_VALIDATION_MSG,
  validateBeaconFilter,
  validatePirFilter,
  validateOtherFilter,
  otherConditionFromDevice,
  validateUidFilter,
  validateUrlFilter,
  validateTagIdList
} from './filterRawDataModel';

import {beaconRangeFromDevice,pirRangeToConfig,pirRangeFromDevice} from './filterRangeModel';
import {formatHexForDisplay,formatHexList} from './filterByListModel';

export {apiErrorMessage, waitForBleReady, waitForBleIdle};

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

async function readStep(
  msg: string,
  read: () => Promise<Record<string, unknown>>,
): Promise<Record<string, unknown>> {
  try {
    return await read();
  } catch (e) {
    const detail = apiErrorMessage(e);
    throw new Error(detail === 'Operation failed' ? msg : `${msg}: ${detail}`);
  }
}

function boolField(res: Record<string, unknown>, key: string): boolean {
  const v = res[key];
  if (typeof v === 'boolean') {
    return v;
  }
  return Number(v) === 1;
}

function strField(res: Record<string, unknown>, key: string): string {
  const v = res[key];
  return v != null ? String(v) : '';
}

function numField(res: Record<string, unknown>, key: string): number {
  return Number(res[key] ?? 0);
}

async function configRun(msg: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    await new Promise<void>(r => setTimeout(r, 120));
  } catch (e) {
    const detail = apiErrorMessage(e);
    throw new Error(
      detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
    );
  }
}

// ==================== Filter type status hub ====================

export async function readFilterTypeStatus(): Promise<FilterTypeStatus> {
  await waitForBleIdle();
  const res = await readStep('Read Filter Type Status Error', () =>
    readPromise(MKSMInterface.read_filter_type_status as ReadFn),
  );
  return {
    iBeacon: boolField(res, 'iBeacon'),
    uid: boolField(res, 'uid'),
    url: boolField(res, 'url'),
    tlm: boolField(res, 'tlm'),
    bxpBeacon: boolField(res, 'bxp_beacon'),
    bxpDeviceInfo: boolField(res, 'bxp_deviceInfo'),
    bxpAcc: boolField(res, 'bxp_acc'),
    bxpTH: boolField(res, 'bxp_th'),
    bxpButton: boolField(res, 'bxp_button'),
    bxpTag: boolField(res, 'bxp_tag'),
    pir: boolField(res, 'pir'),
    other: boolField(res, 'other'),
  };
}

// ==================== BXP Device Info ====================

export async function configBxpDeviceInfoFilter(isOn: boolean): Promise<void> {
  await configRun('Config BXP Device Info Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByBXPDeviceInfoStatus(isOn, s, f),
    ),
  );
}

// ==================== BXP ACC ====================

export async function configBxpAccFilter(isOn: boolean): Promise<void> {
  await configRun('Config BXP ACC Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBXPAccFilterStatus(isOn, s, f),
    ),
  );
}

// ==================== BXP T&H ====================

export async function configBxpThFilter(isOn: boolean): Promise<void> {
  await configRun('Config BXP T&H Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBXPTHFilterStatus(isOn, s, f),
    ),
  );
}

// ==================== Beacon (iBeacon / BXP-iBeacon) ====================

type BeaconVariant = 'beacon' | 'bxpBeacon';

function beaconApiFns(variant: BeaconVariant) {
  if (variant === 'beacon') {
    return {
      statusFn: MKSMInterface.read_filter_by_beacon_status,
      majorFn: MKSMInterface.read_filter_by_beacon_major_range,
      minorFn: MKSMInterface.read_filter_by_beacon_minor_range,
      uuidFn: MKSMInterface.read_filter_by_beacon_uuid,
      configStatus: MKSMInterfaceConfig.configFilterByBeaconStatus,
      configMajor: MKSMInterfaceConfig.configFilterByBeaconMajorMinValue,
      configMinor: MKSMInterfaceConfig.configFilterByBeaconMinorMinValue,
      configUUID: MKSMInterfaceConfig.configFilterByBeaconUUID,
    };
  }
  return {
      statusFn: MKSMInterface.read_filter_by_bxp_beacon_status,
      majorFn: MKSMInterface.read_filter_by_bxp_beacon_major_range,
      minorFn: MKSMInterface.read_filter_by_bxp_beacon_minor_range,
      uuidFn: MKSMInterface.read_filter_by_bxp_beacon_uuid,
      configStatus: MKSMInterfaceConfig.configFilterByBXPBeaconStatus,
      configMajor: MKSMInterfaceConfig.configFilterByBXPBeaconMajorMinValue,
      configMinor: MKSMInterfaceConfig.configFilterByBXPBeaconMinorMinValue,
      configUUID: MKSMInterfaceConfig.configFilterByBXPBeaconUUID,
    };
}

function rangeToDeviceValues(minStr: string, maxStr: string): {
  min: number;
  max: number;
} {
  if (minStr.trim() && maxStr.trim()) {
    return {
      min: parseInt(minStr, 10),
      max: parseInt(maxStr, 10),
    };
  }
  return {min: 0, max: 65535};
}

async function readBeaconVariant(
  variant: BeaconVariant,
): Promise<BeaconFilterState> {
  await waitForBleIdle();
  const {statusFn, majorFn, minorFn, uuidFn} = beaconApiFns(variant);

  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(statusFn as ReadFn),
  );
  const majorRes = await readStep('Read Beacon Major Error', () =>
    readPromise(majorFn as ReadFn),
  );
  const minorRes = await readStep('Read Beacon Minor Error', () =>
    readPromise(minorFn as ReadFn),
  );
  const uuidRes = await readStep('Read Beacon UUID Error', () =>
    readPromise(uuidFn as ReadFn),
  );
  const range = beaconRangeFromDevice(majorRes, minorRes);
  return {
    isOn: boolField(statusRes, 'isOn'),
    ...range,
    uuid: formatHexForDisplay(strField(uuidRes, 'uuid')),
  };
}

export function readIBeaconFilter(): Promise<BeaconFilterState> {
  return readBeaconVariant('beacon');
}

export function readBxpIBeaconFilter(): Promise<BeaconFilterState> {
  return readBeaconVariant('bxpBeacon');
}

async function configBeaconVariant(
  variant: BeaconVariant,
  state: BeaconFilterState,
): Promise<void> {
  if (!validateBeaconFilter(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }

  const {configStatus, configMajor, configMinor, configUUID} = beaconApiFns(variant);

  const major = rangeToDeviceValues(state.minMajor, state.maxMajor);
  const minor = rangeToDeviceValues(state.minMinor, state.maxMinor);

  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) => configStatus(state.isOn, s, f)),
  );
  
  // 检查 configMajor 不为 null 再调用
  if (configMajor) {
    await configRun('Config Beacon Major Error', () =>
      configPromise((s, f) => configMajor(major.min, major.max, s, f)),
    );
  }
  
  if (configMinor) {
    await configRun('Config Beacon Minor Error', () =>
      configPromise((s, f) => configMinor(minor.min, minor.max, s, f)),
    );
  }
  
  if (configUUID) {
    await configRun('Config Beacon UUID Error', () =>
      configPromise((s, f) => configUUID(state.uuid, s, f)),
    );
  }
}

export function configIBeaconFilter(state: BeaconFilterState): Promise<void> {
  return configBeaconVariant('beacon', state);
}

export function configBxpIBeaconFilter(state: BeaconFilterState): Promise<void> {
  return configBeaconVariant('bxpBeacon', state);
}

// ==================== UID ====================

export async function readUidFilter(): Promise<UidFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_uid_status as ReadFn),
  );
  const nsRes = await readStep('Read Namespace ID Error', () =>
    readPromise(MKSMInterface.read_filter_by_uid_namespace_id as ReadFn),
  );
  const instRes = await readStep('Read Instance ID Error', () =>
    readPromise(MKSMInterface.read_filter_by_uid_instance_id as ReadFn),
  );
  return {
    isOn: boolField(statusRes, 'isOn'),
    namespaceID: formatHexForDisplay(strField(nsRes, 'namespaceID')),
    instanceID: formatHexForDisplay(strField(instRes, 'instanceID')),
  };
}

export async function configUidFilter(state: UidFilterState): Promise<void> {
  if (!validateUidFilter(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByUIDStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config Namespace ID Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByUIDNamespaceID(state.namespaceID, s, f),
    ),
  );
  await configRun('Config Instance ID Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByUIDInstanceID(state.instanceID, s, f),
    ),
  );
}

// ==================== URL ====================

export async function readUrlFilter(): Promise<UrlFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_url_status as ReadFn),
  );
  const contentRes = await readStep('Read URL Content Error', () =>
    readPromise(MKSMInterface.read_filter_by_url_content as ReadFn),
  );
  return {
    isOn: boolField(statusRes, 'isOn'),
    content: strField(contentRes, 'url') || strField(contentRes, 'content'),
  };
}

export async function configUrlFilter(state: UrlFilterState): Promise<void> {
  if (!validateUrlFilter(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByURLStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config URL Content Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByURLContent(state.content, s, f),
    ),
  );
}

// ==================== TLM ====================

export async function readTlmFilter(): Promise<TlmFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_tlm_status as ReadFn),
  );
  const verRes = await readStep('Read TLM Version Error', () =>
    readPromise(MKSMInterface.read_filter_by_tlm_version as ReadFn),
  );
  return {
    isOn: boolField(statusRes, 'isOn'),
    version: numField(verRes, 'version'),
  };
}

export async function configTlmFilter(state: TlmFilterState): Promise<void> {
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByTLMStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config TLM Version Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByTLMVersion(state.version, s, f),
    ),
  );
}

// —— BXP Button ——

export async function readBxpButtonFilter(): Promise<BxpButtonFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_bxp_button_filter_status as ReadFn),
  );
  const alarmRes = await readStep('Read BXP-Button Content Error', () =>
    readPromise(MKSMInterface.read_bxp_button_alarm_filter_status as ReadFn),
  );
  return {
    isOn: boolField(statusRes, 'isOn'),
    singlePress: boolField(alarmRes, 'singlePresse'),
    doublePress: boolField(alarmRes, 'doublePresse'),
    longPress: boolField(alarmRes, 'longPresse'),
    abnormal: boolField(alarmRes, 'abnormal'),
  };
}

export async function configBxpButtonFilter(
  state: BxpButtonFilterState,
): Promise<void> {
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByBXPButtonStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config BXP-Button Content Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByBXPButtonAlarmStatus(
        state.singlePress,
        state.doublePress,
        state.longPress,
        state.abnormal,
        s,
        f,
      ),
    ),
  );
}

// —— BXP Tag / TOF list ——

export async function readBxpTagFilter(): Promise<BxpTagFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_bxp_tag_id_status as ReadFn),
  );
  const matchRes = await readStep('Read Filter Precise Match Error', () =>
    readPromise(MKSMInterface.read_precise_match_tag_id_status as ReadFn),
  );
  const revRes = await readStep('Read Reverse Filter Error', () =>
    readPromise(MKSMInterface.read_reverse_filter_tag_id_status as ReadFn),
  );
  const listRes = await readStep('Read TagID List Error', () =>
    readPromise(MKSMInterface.read_filter_bxp_tag_id_list as ReadFn),
  );
  return {
    isOn: boolField(statusRes, 'isOn'),
    match: boolField(matchRes, 'isOn'),
    filter: boolField(revRes, 'isOn'),
    items: formatHexList(listRes.tagIDList),
  };
}

export async function configBxpTagFilter(state: BxpTagFilterState): Promise<void> {
  if (!validateTagIdList(state.items)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByBXPTagIDStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config Filter Precise Match Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configPreciseMatchTagIDStatus(state.match, s, f),
    ),
  );
  await configRun('Config Reverse Filter Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configReverseFilterTagIDStatus(state.filter, s, f),
    ),
  );
  await configRun('Config TagID List Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterBXPTagIDList(state.items, s, f),
    ),
  );
}

// —— PIR ——

export async function readPirFilter(): Promise<PirFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_status as ReadFn),
  );
  const delayRes = await readStep('Read Delay Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_delay_response_status as ReadFn),
  );
  const sensRes = await readStep('Read Sensor Sensitivity Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_sensor_sensitivity as ReadFn),
  );
  const detRes = await readStep('Read Detection Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_detection_status as ReadFn),
  );
  const doorRes = await readStep('Read Pir Door Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_door_status as ReadFn),
  );
  const majorRes = await readStep('Read Filter By Major Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_major_range as ReadFn),
  );
  const minorRes = await readStep('Read Filter By Minor Error', () =>
    readPromise(MKSMInterface.read_filter_by_pir_minor_range as ReadFn),
  );
  const major = pirRangeFromDevice(majorRes);
  const minor = pirRangeFromDevice(minorRes);
  return {
    isOn: boolField(statusRes, 'isOn'),
    delayStatus: numField(delayRes, 'status'),
    sensitivity: numField(sensRes, 'sensitivity'),
    detection: numField(detRes, 'status'),
    doorStatus: numField(doorRes, 'status'),
    minMajor: major.min,
    maxMajor: major.max,
    minMinor: minor.min,
    maxMinor: minor.max,
  };
}

export async function configPirFilter(state: PirFilterState): Promise<void> {
  if (!validatePirFilter(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  const maj = pirRangeToConfig(state.minMajor, state.maxMajor);
  const min = pirRangeToConfig(state.minMinor, state.maxMinor);
  const minMaj = maj.min;
  const maxMaj = maj.max;
  const minMin = min.min;
  const maxMin = min.max;
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config Delay Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirDelayResponseStatus(
        state.delayStatus,
        s,
        f,
      ),
    ),
  );
  await configRun('Config Sensor Sensitivity Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirSensorSensitivity(
        state.sensitivity,
        s,
        f,
      ),
    ),
  );
  await configRun('Config Detection Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirDetectionStatus(
        state.detection,
        s,
        f,
      ),
    ),
  );
  await configRun('Config Pir Door Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirDoorStatus(state.doorStatus, s, f),
    ),
  );
  await configRun('Config Filter By Major Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirMajorMinValue(minMaj, maxMaj, s, f),
    ),
  );
  await configRun('Config Filter By Minor Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByPirMinorMinValue(minMin, maxMin, s, f),
    ),
  );
}

// ==================== Other ====================

export async function readOtherFilter(): Promise<OtherFilterState> {
  await waitForBleIdle();
  const statusRes = await readStep('Read Filter Status Error', () =>
    readPromise(MKSMInterface.read_filter_by_other_status as ReadFn),
  );
  const relRes = await readStep('Read Relationship Error', () =>
    readPromise(MKSMInterface.read_filter_by_other_relationship as ReadFn),
  );
  const condRes = await readStep('Read Conditions Error', () =>
    readPromise(MKSMInterface.read_filter_by_other_conditions as ReadFn),
  );
  const rawList = condRes.conditionList;
  const conditions = Array.isArray(rawList)
    ? (rawList as Array<Record<string, unknown>>).map(otherConditionFromDevice)
    : [];
  return {
    isOn: boolField(statusRes, 'isOn'),
    relationship: numField(relRes, 'relationship'),
    conditions,
  };
}

export async function configOtherFilter(
  state: OtherFilterState,
  relationshipIndex: number,
): Promise<void> {
  if (!validateOtherFilter(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  const count = state.conditions.length;
  const rel = relationshipFromPicker(count, relationshipIndex);
  const list: BLEFilterRawData[] = otherConditionsToBle(state.conditions);
  await configRun('Config Conditions Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByOtherConditions(list, s, f),
    ),
  );
  await configRun('Config Filter Status Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByOtherStatus(state.isOn, s, f),
    ),
  );
  await configRun('Config Relationship Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByOtherRelationship(rel, s, f),
    ),
  );
}