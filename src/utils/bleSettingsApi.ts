import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import {
  apiErrorMessage,
  configPromise,
  readPromise,
  waitForBleIdle,
  waitForBleReady,
} from './mksmApi';
import {
  type BleSettingsState,
  SAVE_VALIDATION_MSG_BLE_SETTINGS,
  txPowerFromLabel,
  validateBleSettings,
} from './bleSettingsModel';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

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

function strField(res: Record<string, unknown>, key: string): string {
  const v = res[key];
  return v != null ? String(v) : '';
}

function boolField(res: Record<string, unknown>, key: string): boolean {
  const v = res[key];
  if (typeof v === 'boolean') {
    return v;
  }
  return v === true || v === 'true' || v === '01' || v === 1;
}

/** 对齐 MKSMBleSettingsModel readDataWithSucBlock 顺序 */
export async function readBleSettings(): Promise<BleSettingsState> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }

  const nameRes = await readStep('Read Device Name Error', () =>
    readPromise(MKSMInterface.read_device_name as ReadFn),
  );
  const intervalRes = await readStep('Read Adv Interval Error', () =>
    readPromise(MKSMInterface.read_adv_interval as ReadFn),
  );
  const timeoutRes = await readStep('Read Broadcast Timeout Error', () =>
    readPromise(MKSMInterface.read_broadcast_timeout as ReadFn),
  );
  const needRes = await readStep('Read Need Password Error', () =>
    readPromise(MKSMInterface.read_connectation_need_password as ReadFn),
  );
  const txRes = await readStep('Read Tx Power Error', () =>
    readPromise(MKSMInterface.read_tx_power as ReadFn),
  );

  return {
    advName: strField(nameRes, 'deviceName'),
    interval: strField(intervalRes, 'interval'),
    timeout: strField(timeoutRes, 'timeout'),
    needPassword: boolField(needRes, 'need'),
    txPower: txPowerFromLabel(strField(txRes, 'txPower')),
  };
}

/** 对齐 MKSMBleSettingsModel configDataWithSucBlock 顺序 */
export async function configBleSettings(state: BleSettingsState): Promise<void> {
  if (!validateBleSettings(state)) {
    throw new Error(SAVE_VALIDATION_MSG_BLE_SETTINGS);
  }
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }

  const interval = parseInt(state.interval, 10);
  const timeout = parseInt(state.timeout, 10);

  await readStep('Config Device Name Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configDeviceName(state.advName, s, f),
    ).then(() => ({})),
  );
  await readStep('Config Adv Interval Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configAdvInterval(interval, s, f),
    ).then(() => ({})),
  );
  await readStep('Config Broadcast Timeout Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configBroadcastTimeout(timeout, s, f),
    ).then(() => ({})),
  );
  await readStep('Config Need Password Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configNeedPassword(state.needPassword, s, f),
    ).then(() => ({})),
  );
  await readStep('Config Tx Power Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configTxPower(state.txPower, s, f),
    ).then(() => ({})),
  );
}

export async function configBlePassword(password: string): Promise<void> {
  if (password.length !== 8) {
    throw new Error(
      'The password should be 8 characters.Please try again.',
    );
  }
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }
  await readStep('Config Password Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configPassword(password, s, f),
    ).then(() => ({})),
  );
}
