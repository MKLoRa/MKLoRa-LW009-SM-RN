import {PositioningStrategy} from '../sdk/MKSMSDKDefines';

export const SAVE_VALIDATION_MSG_AUXILIARY =
  'Opps！Save failed. Please check the input characters and try again.';

export const ALARM_TYPE_OPTIONS = ['NO', 'Alert', 'SOS'] as const;

export const ALERT_TRIGGER_MODE_OPTIONS = [
  'Single Click',
  'Double Click',
  'Long Press 1s',
  'Long Press 2s',
  'Long Press 3s',
  'Long Press 4s',
  'Long Press 5s',
] as const;

export const SOS_TRIGGER_MODE_OPTIONS = [
  'Double Click',
  'Triple Click',
  'Long Press 1s',
  'Long Press 2s',
  'Long Press 3s',
  'Long Press 4s',
  'Long Press 5s',
] as const;

export type DownlinkState = {strategy: number};

export type ManDownState = {
  detection: boolean;
  start: boolean;
  end: boolean;
  strategy: number;
  timeout: string;
  interval: string;
};

export type AlarmFunctionState = {
  alarmType: number;
  exitTime: string;
};

export type AlertAlarmState = {
  mode: number;
  strategy: number;
  notifyStart: boolean;
  notifyEnd: boolean;
};

export type SosAlarmState = {
  mode: number;
  strategy: number;
  reportInterval: string;
  notifyStart: boolean;
  notifyEnd: boolean;
};

export function validateManDown(state: ManDownState): boolean {
  const timeout = parseInt(state.timeout, 10);
  const interval = parseInt(state.interval, 10);
  if (
    !state.timeout ||
    Number.isNaN(timeout) ||
    timeout < 1 ||
    timeout > 120 ||
    !state.interval ||
    Number.isNaN(interval) ||
    interval < 10 ||
    interval > 600
  ) {
    return false;
  }
  return true;
}

export function validateAlarmFunction(state: AlarmFunctionState): boolean {
  const t = parseInt(state.exitTime, 10);
  return !!state.exitTime && !Number.isNaN(t) && t >= 5 && t <= 15;
}

export function validateSosAlarm(state: SosAlarmState): boolean {
  const interval = parseInt(state.reportInterval, 10);
  return (
    !!state.reportInterval &&
    !Number.isNaN(interval) &&
    interval >= 10 &&
    interval <= 600
  );
}

export function clampStrategy(index: number): PositioningStrategy {
  if (index < 0 || index > PositioningStrategy.BLE_GPS) {
    return PositioningStrategy.BLE;
  }
  return index as PositioningStrategy;
}
