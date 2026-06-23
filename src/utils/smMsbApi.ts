import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import MKSMCentralManager from '../sdk/MKSMCentralManager';
import {parseFilterAdvNameList} from '../sdk/MKSMSDKDataAdopter';
import {
  type BleFixState,
  SAVE_VALIDATION_MSG_BLE,
  validateBleFix,
} from './bleFixModel';
import {
  type FilterByListState,
  SAVE_VALIDATION_MSG_FILTER,
  formatHexList,
  validateAdvNameList,
  validateMacList,
} from './filterByListModel';
import {
  type ConnectionSettingsState,
  DEFAULT_CONNECTION_SETTINGS,
  SAVE_VALIDATION_MSG,
  exchangeRegionFromDevice,
  deviceModemToUiModel,
  showCHSection,
  showDutySection,
  showJoinSection,
  validateConnectionSettings,
} from './connectionSettingsModel';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

type ConfigFn = (suc?: () => void, failed?: (e: Error) => void) => void;

let bleReadChain: Promise<unknown> = Promise.resolve();

function enqueueBleRead<T>(fn: () => Promise<T>): Promise<T> {
  const run = () => bleReadChain.then(fn, fn);
  const result = run();
  bleReadChain = result.catch(() => undefined);
  return result;
}

export function readPromise(fn: ReadFn): Promise<Record<string, unknown>> {
  return enqueueBleRead(
    () =>
      new Promise((resolve, reject) => {
        fn(
          data => {
            const payload = data as {result?: Record<string, unknown>} | undefined;
            if (payload?.result != null) {
              resolve(payload.result);
              return;
            }
            reject(new Error('Request data error'));
          },
          err => reject(err),
        );
      }),
  );
}

export function configPromise(fn: ConfigFn): Promise<void> {
  return enqueueBleRead(
    () =>
      new Promise((resolve, reject) => {
        fn(
          () => resolve(),
          err => reject(err),
        );
      }),
  );
}

export async function waitForBleIdle(): Promise<void> {
  await bleReadChain;
}

export async function waitForBleReady(timeoutMs = 5000): Promise<boolean> {
  const central = MKSMCentralManager.shared();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (central.isReadyToCommunicate()) {
      return true;
    }
    await new Promise<void>(r => setTimeout(r, 80));
  }
  return central.isReadyToCommunicate();
}

export function apiErrorMessage(e: unknown): string {
  if (e instanceof Error) {
    return e.message || 'Operation failed';
  }
  return 'Operation failed';
}

export const msbRead = {
  lorawanModem: () => readPromise(MKSMInterface.read_lorawan_modem as ReadFn),
  lorawanRegion: () => readPromise(MKSMInterface.read_lorawan_region as ReadFn),
  lorawanNetworkStatus: () =>
    readPromise(MKSMInterface.read_lorawan_network_status as ReadFn),
  heartbeatInterval: () =>
    readPromise(MKSMInterface.read_heartbeat_interval as ReadFn),
  shutdownPayloadStatus: () =>
    readPromise(MKSMInterface.read_shutdown_payload_status as ReadFn),
  timeZone: () => readPromise(MKSMInterface.read_time_zone as ReadFn),
  lowPowerPayloadStatus: () =>
    readPromise(MKSMInterface.read_low_power_payload_status as ReadFn),
  lorawanDevTimeSyncInterval: () =>
    readPromise(MKSMInterface.read_lorawan_time_sync_interval as ReadFn),
  lorawanNetworkCheckInterval: () =>
    readPromise(MKSMInterface.read_lorawan_network_check_interval as ReadFn),
  lorawanDEVEUI: () => readPromise(MKSMInterface.read_lorawan_deveui as ReadFn),
  lorawanAPPEUI: () => readPromise(MKSMInterface.read_lorawan_appeui as ReadFn),
  lorawanAPPKEY: () => readPromise(MKSMInterface.read_lorawan_appkey as ReadFn),
  lorawanDEVADDR: () =>
    readPromise(MKSMInterface.read_lorawan_devaddr as ReadFn),
  lorawanAPPSKEY: () =>
    readPromise(MKSMInterface.read_lorawan_appskey as ReadFn),
  lorawanNWKSKEY: () =>
    readPromise(MKSMInterface.read_lorawan_nwkskey as ReadFn),
  lorawanCH: () => readPromise(MKSMInterface.read_lorawan_ch as ReadFn),
  lorawanDR: () => readPromise(MKSMInterface.read_lorawan_dr as ReadFn),
  lorawanUplinkStrategy: () =>
    readPromise(MKSMInterface.read_lorawan_uplink_strategy as ReadFn),
  lorawanDutyCycleStatus: () =>
    readPromise(MKSMInterface.read_lorawan_duty_cycle_status as ReadFn),
  lorawanADRACKLimit: () =>
    readPromise(MKSMInterface.read_lorawan_adrack_limit as ReadFn),
  lorawanADRACKDelay: () =>
    readPromise(MKSMInterface.read_lorawan_adrack_delay as ReadFn),
  blePositioningTimeout: () =>
    readPromise(MKSMInterface.read_ble_positioning_timeout as ReadFn),
  blePositioningNumberOfMac: () =>
    readPromise(MKSMInterface.read_ble_positioning_number_of_mac as ReadFn),
  rssiFilterValue: () =>
    readPromise(MKSMInterface.read_rssi_filter_value as ReadFn),
  filterRelationship: () =>
    readPromise(MKSMInterface.read_filter_relationship as ReadFn),
  filterByMacPreciseMatch: () =>
    readPromise(MKSMInterface.read_filter_by_mac_precise_match as ReadFn),
  filterByMacReverseFilter: () =>
    readPromise(MKSMInterface.read_filter_by_mac_reverse_filter as ReadFn),
  filterMACAddressList: () =>
    readPromise(MKSMInterface.read_filter_mac_address_list as ReadFn),
  filterByAdvNamePreciseMatch: () =>
    readPromise(MKSMInterface.read_filter_by_adv_name_precise_match as ReadFn),
  filterByAdvNameReverseFilter: () =>
    readPromise(MKSMInterface.read_filter_by_adv_name_reverse_filter as ReadFn),


  heartbeatPayloadData: () =>
    readPromise(MKSMInterface.read_heartbeat_payload_data as ReadFn),
  parkingPayloadData: () =>
    readPromise(MKSMInterface.read_parking_info_payload_data as ReadFn),
  beaconPayloadData: () =>
    readPromise(MKSMInterface.read_beacon_payload_data as ReadFn),
  lowPowerPayloadData: () =>
    readPromise(MKSMInterface.read_low_power_payload_data as ReadFn),
  shutDownPayloadData: () =>
    readPromise(MKSMInterface.read_shut_down_payload_data as ReadFn),
  eventPayloadData: () =>
    readPromise(MKSMInterface.read_event_payload_data as ReadFn),
};

export const msbConfig = {
  heartbeatInterval: (interval: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configHeartbeatInterval(interval, s, f),
    ),
  timeZone: (timeZone: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configTimeZone(timeZone, s, f),
    ),
  lowPowerPayloadStatus: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLowPowerPayloadStatus(isOn, s, f),
    ),
  shutdownPayloadStatus: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configShutdownPayloadStatus(isOn, s, f),
    ),
  factoryReset: () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.factoryResetWithSucBlock(s, f),
    ),
  lorawanDevTimeSyncInterval: (interval: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configTimeSyncInterval(interval, s, f),
    ),
  lorawanNetworkCheckInterval: (interval: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLorawanNetworkCheckInterval(interval, s, f),
    ),
  modem: (deviceModem: number) =>
    configPromise((s, f) => MKSMInterfaceConfig.configModem(deviceModem, s, f)),
  // ⭐ 修改：直接传入设备值，不再做转换
  region: (deviceRegion: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configRegion(deviceRegion, s, f),
    ),
  blePositioningTimeout: (timeout: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBlePositioningTimeout(timeout, s, f),
    ),
  blePositioningNumberOfMac: (number: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBlePositioningNumberOfMac(number, s, f),
    ),
  rssiFilterValue: (rssi: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configRssiFilterValue(rssi, s, f),
    ),
  filterRelationship: (relationship: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterRelationship(relationship, s, f),
    ),
  filterByMacPreciseMatch: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByMacPreciseMatch(isOn, s, f),
    ),
  filterByMacReverseFilter: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByMacReverseFilter(isOn, s, f),
    ),
  filterMACAddressList: (macList: string[]) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterMACAddressList(macList, s, f),
    ),
  filterByAdvNamePreciseMatch: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByAdvNamePreciseMatch(isOn, s, f),
    ),
  filterByAdvNameReverseFilter: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterByAdvNameReverseFilter(isOn, s, f),
    ),
  filterAdvNameList: (nameList: string[]) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configFilterAdvNameList(nameList, s, f),
    ),
  devEUI: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configDEVEUI(v, s, f)),
  appEUI: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configAPPEUI(v, s, f)),
  appKey: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configAPPKEY(v, s, f)),
  devAddr: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configDEVADDR(v, s, f)),
  appSkey: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configAPPSKEY(v, s, f)),
  nwkSkey: (v: string) =>
    configPromise((s, f) => MKSMInterfaceConfig.configNWKSKEY(v, s, f)),
  ch: (chl: number, chh: number) =>
    configPromise((s, f) => MKSMInterfaceConfig.configCHL(chl, chh, s, f)),
  dr: (dr: number) =>
    configPromise((s, f) => MKSMInterfaceConfig.configDR(dr, s, f)),
  uplinkStrategy: (
    isOn: boolean,
    transmissions: number,
    drl: number,
    drh: number,
  ) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configUplinkStrategy(
        isOn,
        transmissions,
        drl,
        drh,
        s,
        f,
      ),
    ),
  dutyCycle: (isOn: boolean) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configDutyCycleStatus(isOn, s, f),
    ),
  adrAckLimit: (v: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLorawanADRACKLimit(v, s, f),
    ),
  adrAckDelay: (v: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLorawanADRACKDelay(v, s, f),
    ),
  restartDevice: () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.restartDeviceWithSucBlock(s, f),
    ),
  powerOff: () =>
    configPromise((s, f) => MKSMInterfaceConfig.powerOffWithSucBlock(s, f)),

  heartbeatPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configHeartbeatPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),
  parkingPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingInfoPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),
  beaconPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBeaconPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),
  lowPowerPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLowPowerPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),
  
  shutDownPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configShutDownPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),

  eventPayload: (type: number, times: number) =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configEventPayloadWithMessageType(
        type,
        times,
        s,
        f,
      ),
    ),
};

function strField(res: Record<string, unknown>, key: string): string {
  const v = res[key];
  return v != null ? String(v) : '';
}

function numField(res: Record<string, unknown>, key: string): number {
  return Number(res[key] ?? 0);
}

function boolField(res: Record<string, unknown>, key: string): boolean {
  const v = res[key];
  if (typeof v === 'boolean') {
    return v;
  }
  return Number(v) === 1;
}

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

export async function readConnectionSettings(): Promise<ConnectionSettingsState> {
  await waitForBleIdle();
  const base: ConnectionSettingsState = {...DEFAULT_CONNECTION_SETTINGS};

  const modemRes = await readStep('Read Modem Error', msbRead.lorawanModem);
  base.modem = deviceModemToUiModel(numField(modemRes, 'modem') || 1);

  const regionRes = await readStep('Read Region Error', msbRead.lorawanRegion);
  const deviceRegionKey = numField(regionRes, 'region');
  base.region = exchangeRegionFromDevice(deviceRegionKey);

  base.devEUI = strField(
    await readStep('Read DevEUI Error', msbRead.lorawanDEVEUI),
    'devEUI',
  );
  base.appEUI = strField(
    await readStep('Read AppEUI Error', msbRead.lorawanAPPEUI),
    'appEUI',
  );
  base.appKey = strField(
    await readStep('Read AppKey Error', msbRead.lorawanAPPKEY),
    'appKey',
  );
  base.devAddr = strField(
    await readStep('Read DevAddr Error', msbRead.lorawanDEVADDR),
    'devAddr',
  );
  base.appSKey = strField(
    await readStep('Read AppSKEY Error', msbRead.lorawanAPPSKEY),
    'appSkey',
  );
  base.nwkSKey = strField(
    await readStep('Read NWKSKEY Error', msbRead.lorawanNWKSKEY),
    'nwkSkey',
  );

  if (!base.needAdvanceSetting) {
    return base;
  }

  if (showCHSection(base.region)) {
    const ch = await readStep('Read CH Error', msbRead.lorawanCH);
    base.CHL = numField(ch, 'CHL');
    base.CHH = numField(ch, 'CHH');
  }
  if (showDutySection(base.region)) {
    const duty = await readStep(
      'Read Duty Cycle Error',
      msbRead.lorawanDutyCycleStatus,
    );
    base.dutyIsOn = boolField(duty, 'isOn');
  }
  if (showJoinSection(base.region)) {
    const dr = await readStep('Read Dr For Join Error', msbRead.lorawanDR);
    base.join = numField(dr, 'DR');
  }
  const uplink = await readStep(
    'Read Uplink  Strategy Error',
    msbRead.lorawanUplinkStrategy,
  );
  base.adrIsOn = boolField(uplink, 'isOn');
  base.DRL = numField(uplink, 'DRL');
  base.DRH = numField(uplink, 'DRH');

  const limit = await readStep(
    'Read ADR ACK LIMIT Error',
    msbRead.lorawanADRACKLimit,
  );
  base.ackLimit = strField(limit, 'value') || '1';
  const delay = await readStep(
    'Read ADR ACK DELAY Error',
    msbRead.lorawanADRACKDelay,
  );
  base.ackDelay = strField(delay, 'value') || '1';

  return base;
}

export async function configConnectionSettings(
  state: ConnectionSettingsState,
): Promise<void> {
  if (!validateConnectionSettings(state)) {
    throw new Error(SAVE_VALIDATION_MSG);
  }
  await waitForBleIdle();

  const bleStepDelay = () => new Promise<void>(r => setTimeout(r, 120));

  const run = async (msg: string, fn: () => Promise<void>) => {
    try {
      await fn();
      await bleStepDelay();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg
          ? msg
          : `${msg}: ${detail}`,
      );
    }
  };

  await run('Config Modem Error', () => msbConfig.modem(state.modem));
  // ⭐ state.region 已经是设备值（由调用方转换），直接传入
  await run('Config Region Error', () => msbConfig.region(state.region));
  await run('Config DevEUI Error', () => msbConfig.devEUI(state.devEUI));
  await run('Config AppEUI Error', () => msbConfig.appEUI(state.appEUI));

  if (state.modem === 1) {
    await run('Config DevAddr Error', () => msbConfig.devAddr(state.devAddr));
    await run('Config AppSKEY Error', () => msbConfig.appSkey(state.appSKey));
    await run('Config NWKSKEY Error', () => msbConfig.nwkSkey(state.nwkSKey));
  } else {
    await run('Config AppKey Error', () => msbConfig.appKey(state.appKey));
  }

  if (!state.needAdvanceSetting) {
    await run('Connect network error', () => msbConfig.restartDevice());
    return;
  }

  if (showCHSection(state.region)) {
    await run('Config CH Error', () => msbConfig.ch(state.CHL, state.CHH));
  }
  if (showDutySection(state.region)) {
    await run('Config Duty Cycle Error', () =>
      msbConfig.dutyCycle(state.dutyIsOn),
    );
  }
  if (showJoinSection(state.region)) {
    await run('Config DR For Join Error', () => msbConfig.dr(state.join));
  }
  await run('Config Uplink  Strategy Error', () =>
    msbConfig.uplinkStrategy(state.adrIsOn, 1, state.DRL, state.DRH),
  );
  await run('Config ADR ACK LIMIT Error', () =>
    msbConfig.adrAckLimit(Number(state.ackLimit)),
  );
  await run('Config ADR ACK DELAY Error', () =>
    msbConfig.adrAckDelay(Number(state.ackDelay)),
  );
  await run('Connect network error', () => msbConfig.restartDevice());
}

export async function readBleFixSettings(): Promise<BleFixState> {
  await waitForBleIdle();
  const timeoutRes = await readStep('Read Timeout Error', msbRead.blePositioningTimeout);
  const numberRes = await readStep(
    'Read Number Error',
    msbRead.blePositioningNumberOfMac,
  );
  const rssiRes = await readStep('Read Filter Rssi Error', msbRead.rssiFilterValue);
  const relRes = await readStep(
    'Read Filter Relationship Error',
    msbRead.filterRelationship,
  );
  return {
    timeout: strField(timeoutRes, 'timeout') || '5',
    number: strField(numberRes, 'number') || '3',
    rssi: numField(rssiRes, 'rssi'),
    relationship: numField(relRes, 'relationship'),
  };
}

export async function configBleFixSettings(state: BleFixState): Promise<void> {
  if (!validateBleFix(state)) {
    throw new Error(SAVE_VALIDATION_MSG_BLE);
  }
  const bleStepDelay = () => new Promise<void>(r => setTimeout(r, 120));
  const run = async (msg: string, fn: () => Promise<void>) => {
    try {
      await fn();
      await bleStepDelay();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
      );
    }
  };
  await run('Config Timeout Error', () =>
    msbConfig.blePositioningTimeout(parseInt(state.timeout, 10)),
  );
  await run('Config Number Error', () =>
    msbConfig.blePositioningNumberOfMac(parseInt(state.number, 10)),
  );
  await run('Config Filter Rssi Error', () =>
    msbConfig.rssiFilterValue(state.rssi),
  );
  await run('Config Filter Relationship Error', () =>
    msbConfig.filterRelationship(state.relationship),
  );
}

function readAdvNameListPromise(): Promise<string[]> {
  return enqueueBleRead(
    () =>
      new Promise((resolve, reject) => {
        MKSMInterface.read_filter_adv_name_list(
          data => {
            const payload = data as {result?: unknown};
            const r = payload?.result;
            if (Array.isArray(r)) {
              resolve(parseFilterAdvNameList(r as Uint8Array[]));
              return;
            }
            if (
              r &&
              typeof r === 'object' &&
              Array.isArray((r as {nameList?: string[]}).nameList)
            ) {
              resolve((r as {nameList: string[]}).nameList);
              return;
            }
            reject(new Error('Request data error'));
          },
          err => reject(err),
        );
      }),
  );
}

export async function readFilterByMacSettings(): Promise<FilterByListState> {
  await waitForBleIdle();
  const matchRes = await readStep(
    'Read Filter Precise Match Error',
    msbRead.filterByMacPreciseMatch,
  );
  const filterRes = await readStep(
    'Read Reverse Filter Error',
    msbRead.filterByMacReverseFilter,
  );
  const listRes = await readStep('Read Mac List Error', msbRead.filterMACAddressList);
  return {
    match: boolField(matchRes, 'isOn'),
    filter: boolField(filterRes, 'isOn'),
    items: formatHexList(listRes.macList),
  };
}

export async function configFilterByMacSettings(
  state: FilterByListState,
): Promise<void> {
  const macList = state.items.map(s => s.trim()).filter(Boolean);
  if (!validateMacList(macList)) {
    throw new Error(SAVE_VALIDATION_MSG_FILTER);
  }
  const delay = () => new Promise<void>(r => setTimeout(r, 120));
  const run = async (msg: string, fn: () => Promise<void>) => {
    try {
      await fn();
      await delay();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
      );
    }
  };
  await run('Config Filter Precise Match Error', () =>
    msbConfig.filterByMacPreciseMatch(state.match),
  );
  await run('Config Reverse Filter Error', () =>
    msbConfig.filterByMacReverseFilter(state.filter),
  );
  await run('Config Mac List Error', () =>
    msbConfig.filterMACAddressList(macList),
  );
}

export async function readFilterByAdvNameSettings(): Promise<FilterByListState> {
  await waitForBleIdle();
  const matchRes = await readStep(
    'Read Filter Precise Match Error',
    msbRead.filterByAdvNamePreciseMatch,
  );
  const filterRes = await readStep(
    'Read Reverse Filter Error',
    msbRead.filterByAdvNameReverseFilter,
  );
  let nameList: string[] = [];
  try {
    nameList = await readAdvNameListPromise();
  } catch (e) {
    const detail = apiErrorMessage(e);
    throw new Error(
      detail === 'Operation failed'
        ? 'Read Adv Name List Error'
        : `Read Adv Name List Error: ${detail}`,
    );
  }
  return {
    match: boolField(matchRes, 'isOn'),
    filter: boolField(filterRes, 'isOn'),
    items: nameList,
  };
}

export async function configFilterByAdvNameSettings(
  state: FilterByListState,
): Promise<void> {
  const nameList = state.items.map(s => s.trim()).filter(Boolean);
  if (!validateAdvNameList(nameList)) {
    throw new Error(SAVE_VALIDATION_MSG_FILTER);
  }
  const delay = () => new Promise<void>(r => setTimeout(r, 120));
  const run = async (msg: string, fn: () => Promise<void>) => {
    try {
      await fn();
      await delay();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
      );
    }
  };
  await run('Config Filter Precise Match Error', () =>
    msbConfig.filterByAdvNamePreciseMatch(state.match),
  );
  await run('Config Reverse Filter Error', () =>
    msbConfig.filterByAdvNameReverseFilter(state.filter),
  );
  await run('Config Adv Name List Error', () =>
    msbConfig.filterAdvNameList(nameList),
  );
}


export type MessageTypePayloadState = {
  heartbeat: {type: number; maxTimes: number};
  parking: {type: number; maxTimes: number};
  beacon: {type: number; maxTimes: number};
  lowPower: {type: number; maxTimes: number};
  shutDown: {type: number; maxTimes: number};
  event: {type: number; maxTimes: number};
};

/** 对齐 MKAEMessageTypeModel readDataWithSucBlock */
export async function readMessageTypeSettings(): Promise<MessageTypePayloadState> {
  await waitForBleIdle();
  const steps: Array<[string, () => Promise<Record<string, unknown>>]> = [
    ['Read Heartbeat Payload Error', msbRead.heartbeatPayloadData],
    ['Read Parking Payload Error', msbRead.parkingPayloadData],
    ['Read Beacon Payload Error', msbRead.beaconPayloadData],
    ['Read Low-Power Payload Error', msbRead.lowPowerPayloadData],
    ['Read Shut Down Payload Error', msbRead.shutDownPayloadData],
    ['Read Event Payload Error', msbRead.eventPayloadData],
  ];
  const results: Array<{type: number; maxTimes: number}> = [];
  for (const [msg, read] of steps) {
    try {
      results.push(parsePayloadReadResult(await read()));
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(detail === 'Operation failed' ? msg : `${msg}: ${detail}`);
    }
  }
  const [
    heartbeat,
    parking,
    beacon,
    lowPower,
    shutDown,
    event,
  ] = results;
  return {heartbeat, parking, beacon, lowPower, shutDown, event};
}

/** 对齐 MKAEMessageTypeModel configDataWithSucBlock */
export async function configMessageTypeSettings(
  state: MessageTypePayloadState,
): Promise<void> {
  await waitForBleIdle();
  const bleStepDelay = () => new Promise<void>(r => setTimeout(r, 120));
  const steps: Array<
    [string, (type: number, times: number) => Promise<void>, {type: number; maxTimes: number}]
  > = [
    ['Config Heartbeat Payload Error', msbConfig.heartbeatPayload, state.heartbeat],
    ['Config Parking Payload Error', msbConfig.parkingPayload, state.parking],
    ['Config Beacon Payload Error', msbConfig.beaconPayload, state.beacon],
    ['Config Low-Power Payload Error', msbConfig.lowPowerPayload, state.lowPower],
    ['Config Shut Down Payload Error', msbConfig.shutDownPayload, state.shutDown],
    ['Config Event Payload Error', msbConfig.eventPayload, state.event],
  ];
  for (const [msg, config, payload] of steps) {
    try {
      await config(payload.type, payload.maxTimes + 1);
      await bleStepDelay();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
      );
    }
  }
}

/** 解析 payload 读结果：retransmissionTimes 为 1~4，UI 下标为 times-1 */
export function parsePayloadReadResult(
  res: Record<string, unknown>,
): {type: number; maxTimes: number} {
  const type = Number(res.type ?? 0);
  const retrans = Number(res.retransmissionTimes ?? 1);
  return {type, maxTimes: Math.max(0, Math.min(3, retrans - 1))};
}

export type {ConnectionSettingsState};
export type {BleFixState} from './bleFixModel';
export type {FilterByListState} from './filterByListModel';