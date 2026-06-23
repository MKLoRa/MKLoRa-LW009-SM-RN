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

export type DeviceSettingState = {
  timeZone: number;
  lowPowerPayload: boolean;
};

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

function boolField(res: Record<string, unknown>, key = 'isOn'): boolean {
  const v = res[key];
  if (typeof v === 'boolean') {
    return v;
  }
  return v === true || v === 'true' || v === '01' || v === 1;
}

function intField(res: Record<string, unknown>, key: string): number {
  const v = res[key];
  if (typeof v === 'number') {
    return v;
  }
  const n = parseInt(String(v ?? '0'), 10);
  return Number.isNaN(n) ? 0 : n;
}

async function ensureBle(): Promise<void> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }
}

/** 对齐 MKSMDeviceSettingModel readDataWithSucBlock */
export async function readDeviceSettings(): Promise<DeviceSettingState> {
  await ensureBle();

  const tzRes = await readStep('Read Time Zone Error', () =>
    readPromise(MKSMInterface.read_time_zone as ReadFn),
  );
  const payloadRes = await readStep('Read Low Power Payload Error', () =>
    readPromise(MKSMInterface.read_low_power_payload_status as ReadFn),
  );

  return {
    timeZone: intField(tzRes, 'timeZone') + 24,
    lowPowerPayload: boolField(payloadRes),
  };
}

export async function configDeviceTimeZone(timeZoneIndex: number): Promise<void> {
  await ensureBle();
  await readStep('Config Time Zone Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configTimeZone(timeZoneIndex - 24, s, f),
    ).then(() => ({})),
  );
}

export async function configDeviceLowPowerPayload(isOn: boolean): Promise<void> {
  await ensureBle();
  await readStep('Config Low Power Payload Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configLowPowerPayloadStatus(isOn, s, f),
    ).then(() => ({})),
  );
}

export async function factoryResetDevice(): Promise<void> {
  await ensureBle();
  await readStep('Factory Reset Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.factoryResetWithSucBlock(s, f),
    ).then(() => ({})),
  );
}
