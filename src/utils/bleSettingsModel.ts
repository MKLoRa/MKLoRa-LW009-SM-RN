import {TxPower} from '../sdk/MKSMSDKDefines';

export type BleSettingsState = {
  advName: string;
  interval: string;
  timeout: string;
  needPassword: boolean;
  txPower: TxPower;
};

export const SAVE_VALIDATION_MSG_BLE_SETTINGS =
  'Opps！Save failed. Please check the input characters and try again.';

/** 对齐 PB mk_sm_deviceTxPower：(-40,-20,-16,-12,-8,-4,0,+3,+4) */
export const PB_BLE_TX_POWER_LEVELS: readonly TxPower[] = [
  TxPower.Neg40dBm,
  TxPower.Neg20dBm,
  TxPower.Neg16dBm,
  TxPower.Neg12dBm,
  TxPower.Neg8dBm,
  TxPower.Neg4dBm,
  TxPower.dBm0,
  TxPower.dBm3,
  TxPower.dBm4,
] as const;

const PB_BLE_TX_POWER_LABELS = [
  '-40dBm',
  '-20dBm',
  '-16dBm',
  '-12dBm',
  '-8dBm',
  '-4dBm',
  '0dBm',
  '3dBm',
  '4dBm',
] as const;

export function pbBleTxPowerIndex(power: TxPower): number {
  const idx = PB_BLE_TX_POWER_LEVELS.indexOf(power);
  return idx >= 0 ? idx : 5;
}

export function pbBleTxPowerFromIndex(index: number): TxPower {
  return PB_BLE_TX_POWER_LEVELS[index] ?? TxPower.Neg4dBm;
}

export function txPowerLabel(power: TxPower): string {
  const idx = pbBleTxPowerIndex(power);
  return PB_BLE_TX_POWER_LABELS[idx] ?? '0dBm';
}

/** 设备读回为 dBm 文案（MKSMFTaskAdopter fetchTxPowerValueString） */
export function txPowerFromLabel(label: string): TxPower {
  const idx = PB_BLE_TX_POWER_LABELS.indexOf(
    label as (typeof PB_BLE_TX_POWER_LABELS)[number],
  );
  return pbBleTxPowerFromIndex(idx >= 0 ? idx : 5);
}

export function validateBleSettings(state: BleSettingsState): boolean {
  if (state.advName.length > 16) {
    return false;
  }
  const interval = parseInt(state.interval, 10);
  if (!state.interval || Number.isNaN(interval) || interval < 1 || interval > 100) {
    return false;
  }
  const timeout = parseInt(state.timeout, 10);
  if (!state.timeout || Number.isNaN(timeout) || timeout < 1 || timeout > 60) {
    return false;
  }
  return true;
}

export function validateBleSettingsOrMessage(
  state: BleSettingsState,
): string | null {
  if (!validateBleSettings(state)) {
    return SAVE_VALIDATION_MSG_BLE_SETTINGS;
  }
  return null;
}
