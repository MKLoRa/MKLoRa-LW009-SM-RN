import {LoRaWanModem, LoRaWanRegion} from '../sdk/MKSMSDKDefines';

/** 对齐 iOS MKSMLoRaSettingModel RegionList（UI 显示，跳过 CN470、CN779、EU433） */
export const REGION_OPTIONS = [
  'AS923',    // UI 0  → 设备值 0
  'AU915',    // UI 1  → 设备值 1
  'EU868',    // UI 2  → 设备值 5
  'KR920',    // UI 3  → 设备值 6
  'IN865',    // UI 4  → 设备值 7
  'US915',    // UI 5  → 设备值 8
  'RU864',    // UI 6  → 设备值 9
  'AS923-1',  // UI 7  → 设备值 10
  'AS923-2',  // UI 8  → 设备值 11
  'AS923-3',  // UI 9  → 设备值 12
  'AS923-4',  // UI 10 → 设备值 13
] as const;

export const MODEM_OPTIONS = ['ABP', 'OTAA'] as const;

/** 1=ABP, 2=OTAA (iOS model) */
export type ConnectionSettingsState = {
  modem: number;
  devEUI: string;
  appEUI: string;
  appKey: string;
  devAddr: string;
  appSKey: string;
  nwkSKey: string;
  region: number;  // UI 下标 0-10
  needAdvanceSetting: boolean;
  advancedStatus: boolean;
  CHL: number;
  CHH: number;
  dutyIsOn: boolean;
  join: number;
  adrIsOn: boolean;
  transmissions: number;
  DRL: number;
  DRH: number;
  ackLimit: string;
  ackDelay: string;
};

export const DEFAULT_CONNECTION_SETTINGS: ConnectionSettingsState = {
  modem: 1,
  devEUI: '',
  appEUI: '',
  appKey: '',
  devAddr: '',
  appSKey: '',
  nwkSKey: '',
  region: 0,
  needAdvanceSetting: true,
  advancedStatus: false,
  CHL: 0,
  CHH: 0,
  dutyIsOn: false,
  join: 0,
  adrIsOn: true,
  transmissions: 1,
  DRL: 0,
  DRH: 0,
  ackLimit: '',
  ackDelay: '',
};

/** 设备值 → UI 下标（读取时转换） */
export function exchangeRegionFromDevice(deviceRegion: number): number {
  console.log('[转换-读取] 设备返回的原始 region 值:', deviceRegion);
  let result: number;
  if (deviceRegion <= 1) {
    result = deviceRegion;
  } else {
    result = deviceRegion - 3;
  }
  console.log('[转换-读取] 转换后的 UI 下标:', result);
  console.log('[转换-读取] 对应的 UI 名称:', REGION_OPTIONS[result]);
  return result;
}

/** UI 下标 → 设备值（配置时转换） */
export function uiRegionToDeviceRegion(uiIndex: number): number {
  console.log('[转换-配置] UI 下标:', uiIndex);
  console.log('[转换-配置] UI 名称:', REGION_OPTIONS[uiIndex]);
  let result: number;
  if (uiIndex <= 1) {
    result = uiIndex;
  } else {
    result = uiIndex + 3;
  }
  console.log('[转换-配置] 转换后的设备枚举值:', result);
  return result;
}

/**
 * 设备 read modem → Model 1=ABP / 2=OTAA
 */
export function deviceModemToUiModel(deviceModem: number): number {
  if (deviceModem === 1 || deviceModem === 2) {
    return deviceModem;
  }
  return deviceModem === 0 ? 2 : 1;
}

export function uiModemToDeviceModem(uiModem: number): LoRaWanModem {
  return (uiModem - 1) as LoRaWanModem;
}

function loadStringWithMaxValue(max: number): string[] {
  return Array.from({length: max + 1}, (_, i) => String(i));
}

/** 对齐 iOS CHLValueList */
export function chlValueList(region: number): string[] {
  if (region === 1 || region === 5) {
    // AU915, US915: 0-63
    return loadStringWithMaxValue(63);
  }
  if (region === 2 || region === 3 || region === 4) {
    // EU868, KR920, IN865: 0-2
    return loadStringWithMaxValue(2);
  }
  // RU864, AS923, AS923-1~4: 0-1
  return loadStringWithMaxValue(1);
}

export function chhValueList(region: number, chl: number): string[] {
  const list = chlValueList(region);
  return list.slice(chl);
}

/** 对齐 iOS DRValueList */
export function drValueList(region: number): string[] {
  if (region === 0 || region === 7 || region === 8 || region === 9 || region === 10) {
    // AS923, AS923-1, AS923-2, AS923-3, AS923-4: 2,3,4,5
    return ['2', '3', '4', '5'];
  }
  if (region === 1) {
    // AU915: 2,3,4,5,6
    return ['2', '3', '4', '5', '6'];
  }
  if (region === 5) {
    // US915: 0-4
    return loadStringWithMaxValue(4);
  }
  // EU868, KR920, IN865, RU864: 0-5
  return loadStringWithMaxValue(5);
}

export function drlValueList(region: number): string[] {
  return drValueList(region);
}

export function drhValueList(region: number, drl: number): string[] {
  const list = drlValueList(region);
  const lowIndex = Math.max(
    0,
    list.findIndex(v => Number(v) === drl),
  );
  return list.slice(lowIndex);
}

export function indexInList(list: string[], value: number): number {
  const idx = list.findIndex(v => Number(v) === value);
  return idx >= 0 ? idx : 0;
}

/** 对齐 iOS: CH 显示条件 (region == 1 || region == 5) AU915, US915 */
export function showCHSection(region: number): boolean {
  return region === 1 || region === 5;
}

/** 对齐 iOS: Duty-cycle 显示条件 (region == 2 || region == 6) EU868, RU864 */
export function showDutySection(region: number): boolean {
  return region === 2 || region === 6;
}

/** 对齐 iOS: DR For Join 显示条件 (region == 2 || region == 3 || region == 4 || region == 6) EU868, KR920, IN865, RU864 */
export function showJoinSection(region: number): boolean {
  return region === 2 || region === 3 || region === 4 || region === 6;
}

/** 对齐 iOS configAdvanceSettingDefaultParams */
export function advanceDefaultsForRegion(
  region: number,
  base: ConnectionSettingsState,
): Partial<ConnectionSettingsState> {
  const next: Partial<ConnectionSettingsState> = {
    CHL: 0,
    CHH: 0,
    dutyIsOn: false,
    adrIsOn: true,
    transmissions: 1,
    join: 0,
    DRL: 0,
    DRH: 0,
  };

  // CHL/CHH 默认值
  if (region === 1 || region === 5) {
    // AU915, US915
    next.CHL = 8;
    next.CHH = 15;
  } else if (region === 2 || region === 3 || region === 4) {
    // EU868, KR920, IN865
    next.CHH = 2;
  } else if (region === 0 || region === 6 || region === 7 || region === 8 || region === 9 || region === 10) {
    // AS923, RU864, AS923-1, AS923-2, AS923-3, AS923-4
    next.CHH = 1;
  }

  // join/DRL/DRH 默认值
  if (region === 0 || region === 1 || region === 7 || region === 8 || region === 9 || region === 10) {
    // AS923, AU915, AS923-1, AS923-2, AS923-3, AS923-4
    next.join = 2;
    next.DRL = 2;
    next.DRH = 2;
  } else {
    next.join = 0;
    next.DRL = 0;
    next.DRH = 0;
  }

  return next;
}

const HEX_RE = /^[0-9a-fA-F]*$/;

export function isValidHex(s: string, len?: number): boolean {
  if (!s || !HEX_RE.test(s)) {
    return false;
  }
  if (len != null && s.length !== len) {
    return false;
  }
  return true;
}

export function filterHexInput(text: string, maxLength: number): string {
  return text.replace(/[^0-9a-fA-F]/gi, '').slice(0, maxLength).toLowerCase();
}

export function filterDigits(text: string, maxLength: number): string {
  return text.replace(/\D/g, '').slice(0, maxLength);
}

/** 对齐 iOS MKSMLoRaSettingModel checkParams */
export function validateConnectionSettings(
  s: ConnectionSettingsState,
): boolean {
  if (s.modem !== 1 && s.modem !== 2) {
    return false;
  }
  if (!isValidHex(s.devEUI, 16) || !isValidHex(s.appEUI, 16)) {
    return false;
  }
  if (s.modem === 1) {
    if (
      !isValidHex(s.devAddr, 8) ||
      !isValidHex(s.nwkSKey, 32) ||
      !isValidHex(s.appSKey, 32)
    ) {
      return false;
    }
  } else if (!isValidHex(s.appKey, 32)) {
    return false;
  }
  if (s.region < 0 || s.region > 13) {
    return false;
  }
  if (!s.needAdvanceSetting || !s.advancedStatus) {
    return true;
  }
  if (showCHSection(s.region)) {
    if (s.CHL < 0 || s.CHL > 95 || s.CHH < s.CHL || s.CHH > 95) {
      return false;
    }
  }
  if (showJoinSection(s.region)) {
    if (s.join < 0 || s.join > 5) {
      return false;
    }
  }
  if (s.DRL < 0 || s.DRL > 6 || s.DRH < s.DRL || s.DRH > 6) {
    return false;
  }
  if (s.transmissions < 0 || s.transmissions > 1) {
    return false;
  }
  const limit = Number(s.ackLimit);
  const delay = Number(s.ackDelay);
  if (!s.ackLimit || limit < 1 || limit > 100) {
    return false;
  }
  if (!s.ackDelay || delay < 1 || delay > 100) {
    return false;
  }
  return true;
}

export const SAVE_VALIDATION_MSG =
  'Opps！Save failed. Please check the input characters and try again.';