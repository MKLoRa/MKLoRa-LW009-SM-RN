// smParkAdvancedApi.ts

import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import {
  apiErrorMessage,
  configPromise,
  readPromise,
  waitForBleIdle,
  waitForBleReady,
} from './mksmApi';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

export interface ParkAdvancedSettingsState {
  isOn: boolean;
  triggerValue: string;
  delayTime: string;
  detectionTime?: string;
  partStatus: string;
  slotType: number;
  xThreshold: string;
  yThreshold: string;
  zThreshold: string;
}

async function readStep(
  msg: string,
  fn: () => Promise<Record<string, unknown>>,
): Promise<Record<string, unknown>> {
  try {
    return await fn();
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

/** 读取 Parking Advanced Settings */
export async function readParkAdvancedSettings(): Promise<ParkAdvancedSettingsState> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }

  // 1. 读取 Part Status
  const partStatusRes = await readStep('Read Parking Part Status Error', () =>
    readPromise(MKSMInterface.read_parking_part_status as ReadFn),
  );

  // 2. 读取 Detection Times
  await configPromise((s, f) =>
    MKSMInterfaceConfig.readParkingDetectionTimesWithSucBlock(s, f),
  );

  // 3. 读取 Park Threshold
  const thresholdRes = await readStep('Read Park Threshold Error', () =>
    readPromise(MKSMInterface.read_parking_detection_threshold as ReadFn),
  );

  // 4. 读取 Parking Slot Type
  const slotTypeRes = await readStep('Read Parking Slot Type Error', () =>
    readPromise(MKSMInterface.read_parking_slot_type as ReadFn),
  );

  // 5. 读取 Calibration Switch
  const switchRes = await readStep('Read Calibration Switch Error', () =>
    readPromise(MKSMInterface.read_self_calibration_switch as ReadFn),
  );

  // 6. 读取 Trigger Value
  const triggerRes = await readStep('Read Trigger Value Error', () =>
    readPromise(MKSMInterface.read_self_calibration_trigger_value as ReadFn),
  );

  // 7. 读取 Delay Time
  const delayRes = await readStep('Read Delay Time Error', () =>
    readPromise(MKSMInterface.read_self_calibration_delay_time as ReadFn),
  );

  // 解析 Part Status: 0:Sleep, 1:Normal, 2:Upgrading
  const status = numField(partStatusRes, 'status');
  let partStatus = 'Sleep';
  if (status === 1) {
    partStatus = 'Normal';
  } else if (status === 2) {
    partStatus = 'Upgrading';
  }

  return {
    isOn: boolField(switchRes, 'isOn'),
    triggerValue: strField(triggerRes, 'value'),
    delayTime: strField(delayRes, 'time'),
    partStatus: partStatus,
    slotType: numField(slotTypeRes, 'type'),
    xThreshold: strField(thresholdRes, 'xAxis'),
    yThreshold: strField(thresholdRes, 'yAxis'),
    zThreshold: strField(thresholdRes, 'zAxis'),
  };
}

/** 配置 Parking Advanced Settings */
export async function configParkAdvancedSettings(
  state: ParkAdvancedSettingsState,
): Promise<void> {
  const trigger = parseInt(state.triggerValue, 10);
  const delay = parseInt(state.delayTime, 10);
  const x = parseInt(state.xThreshold, 10);
  const y = parseInt(state.yThreshold, 10);
  const z = parseInt(state.zThreshold, 10);

  if (
    !state.triggerValue ||
    Number.isNaN(trigger) ||
    trigger < 600 ||
    trigger > 6000 ||
    !state.delayTime ||
    Number.isNaN(delay) ||
    delay < 30 ||
    delay > 240 ||
    !state.xThreshold ||
    Number.isNaN(x) ||
    x < 6 ||
    x > 19999 ||
    !state.yThreshold ||
    Number.isNaN(y) ||
    y < 6 ||
    y > 19999 ||
    !state.zThreshold ||
    Number.isNaN(z) ||
    z < 6 ||
    z > 19999
  ) {
    throw new Error('Opps！Save failed. Please check the input characters and try again.');
  }

  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }

  const delayFn = () => new Promise<void>(r => setTimeout(r, 120));

  const steps: Array<[string, () => Promise<void>]> = [
    ['Config Park Threshold Error', () =>
      configPromise((s, f) =>
        MKSMInterfaceConfig.configParkingDetectionThreshold(x, y, z, s, f),
      ),
    ],
    ['Config Parking Slot Type Error', () =>
      configPromise((s, f) =>
        MKSMInterfaceConfig.configParkingSlotType(state.slotType, s, f),
      ),
    ],
    ['Config Calibration Switch Error', () =>
      configPromise((s, f) =>
        MKSMInterfaceConfig.configSelfCalibrationSwitch(state.isOn, s, f),
      ),
    ],
    ['Config Trigger Value Error', () =>
      configPromise((s, f) =>
        MKSMInterfaceConfig.configSelfCalibrationTriggerValue(trigger, s, f),
      ),
    ],
    ['Config Delay Time Error', () =>
      configPromise((s, f) =>
        MKSMInterfaceConfig.configSelfCalibrationDelayTime(delay, s, f),
      ),
    ],
  ];

  for (const [msg, fn] of steps) {
    try {
      await fn();
      await delayFn();
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(
        detail === 'Operation failed' || detail === msg ? msg : `${msg}: ${detail}`,
      );
    }
  }
}