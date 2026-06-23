import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import {binaryByHex} from './BleHexUtils';
import {
  apiErrorMessage,
  configPromise,
  readPromise,
  waitForBleIdle,
  waitForBleReady,
} from './mksmApi';
import {type SelftestFormState} from './selftestModel';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

export type SelftestState = SelftestFormState;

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
  return v === 1 || v === '1' || v === true;
}

async function ensureBle(): Promise<void> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }
}

/** 对齐 MKSMSelftestModel readDataWithSucBlock */
export async function readSelftest(): Promise<SelftestState> {
  await ensureBle();

  const pcbaRes = await readStep('Read PCBA Status Error', () =>
    readPromise(MKSMInterface.read_pcba_status as ReadFn),
  );
  const selfRes = await readStep('Read Self Test Status Error', () =>
    readPromise(MKSMInterface.read_selftest_status as ReadFn),
  );
  const calibrationRes = await readStep('Read Calibration Status Error', () =>
    readPromise(MKSMInterface.read_calibration_status as ReadFn),
  );
  const slaveInfoRes = await readStep('Read Slave System Info Error', () =>
    readPromise(MKSMInterface.read_slave_system_info as ReadFn),
  );
  const logRes = await readStep('Read Slave Logs Status Error', () =>
    readPromise(MKSMInterface.read_parking_system_logs as ReadFn),
  );

  const statusHex = strField(selfRes, 'status');
  const binary = binaryByHex(statusHex);
  const htStatus = binary.length > 7 ? binary.charAt(7) : '0';
  const slave = binary.length > 6 ? binary.charAt(6) : '0';

  return {
    pcbaStatus: strField(pcbaRes, 'status'),
    htStatus,
    slave,
    calibrationStatus: boolField(calibrationRes, 'status'),
    fwVersion: strField(slaveInfoRes, 'firmware'),
    hwVersion: strField(slaveInfoRes, 'hardware'),
    protocolVersion: strField(slaveInfoRes, 'protocolVersion'),
    logIsOn: boolField(logRes, 'isOn'),
  };
}

/** 对齐 sm_configParkingSystemLogs */
export async function configParkingSystemLogs(isOn: boolean): Promise<void> {
  await ensureBle();
  try {
    await configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingSystemLogs(isOn, s, f),
    );
  } catch (e) {
    const detail = apiErrorMessage(e);
    throw new Error(
      detail === 'Operation failed'
        ? 'Config Parking System Logs Error'
        : detail,
    );
  }
}

export function selftestStatusDisplay(
  htStatus: string,
  slave: string,
): Record<number, string> {
  const htN = parseInt(htStatus, 10);
  const slaveN = parseInt(slave, 10);
  const out: Record<number, string> = {};
  if (htN === 0 && slaveN === 0) {
    out[0] = '0';
  }
  if (htN === 1) {
    out[1] = '1';
  }
  if (slaveN === 1) {
    out[2] = '2';
  }
  return out;
}

export function pcbaStatusDisplay(status: string): Record<number, string> {
  const n = parseInt(status, 10);
  const out: Record<number, string> = {};
  if (n === 0) {
    out[0] = '0';
  } else if (n === 1) {
    out[1] = '1';
  } else if (n === 2) {
    out[2] = '2';
  }
  return out;
}

export function calibrationStatusDisplay(
  calibrated: boolean,
): Record<number, string> {
  const out: Record<number, string> = {};
  if (!calibrated) {
    out[0] = '0';
  } else {
    out[1] = '1';
  }
  return out;
}
