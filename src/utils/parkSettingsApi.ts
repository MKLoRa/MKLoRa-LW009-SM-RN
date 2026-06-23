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

export type ParkSettingsState = {
  algorithms: number;
  sensitivity: number;
  cycle: string;
  duration: string;
  bleReportSwitch: number;
  independentDataReport: number;
};

export const ALGORITHM_OPTIONS = [
  'Magnetic Sensor Only',
  'Radar Only',
  'Joint Detection(Magnetic&Radar)',
] as const;

export const SENSITIVITY_OPTIONS = ['1', '2', '3', '4', '5', '6', '7'] as const;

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

function strField(res: Record<string, unknown>, key: string): string {
  const v = res[key];
  return v != null ? String(v) : '';
}

function numField(res: Record<string, unknown>, key: string): number {
  return Number(res[key] ?? 0);
}

function boolToSwitch(v: unknown): number {
  if (typeof v === 'boolean') {
    return v ? 1 : 0;
  }
  return Number(v) === 1 ? 1 : 0;
}

async function ensureBle(): Promise<void> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }
}

/** 对齐 MKSMParkSettingsPageModel readDataWithSucBlock */
export async function readParkSettings(): Promise<ParkSettingsState> {
  await ensureBle();

  const sensitivityRes = await readStep('Read Detection Sensitivity Error', () =>
    readPromise(MKSMInterface.read_parking_detection_sensitivity as ReadFn),
  );
  const algorithmsRes = await readStep('Read Detection Alogorithms Error', () =>
    readPromise(MKSMInterface.read_parking_detection_alogorithms as ReadFn),
  );
  const cycleRes = await readStep('Read Detection Cycle Error', () =>
    readPromise(MKSMInterface.read_parking_detection_cycle as ReadFn),
  );
  const durationRes = await readStep(
    'Read Detection Confirmation Duration Error',
    () =>
      readPromise(
        MKSMInterface.read_parking_detection_confirmation_duration as ReadFn,
      ),
  );
  const packageRes = await readStep('Read Parking Detection Package Error', () =>
    readPromise(MKSMInterface.read_parking_detection_package as ReadFn),
  );

  const sensitivityDevice = numField(sensitivityRes, 'sensitivity');
  return {
    sensitivity: Math.max(0, sensitivityDevice - 1),
    algorithms: numField(algorithmsRes, 'alogorithms'),
    cycle: strField(cycleRes, 'cycle'),
    duration: strField(durationRes, 'duration'),
    bleReportSwitch: boolToSwitch(packageRes.beaconStatus),
    independentDataReport: boolToSwitch(packageRes.parkingStatus),
  };
}

export function validateParkSettings(state: ParkSettingsState): boolean {
  const cycle = parseInt(state.cycle, 10);
  const duration = parseInt(state.duration, 10);
  if (!state.cycle || Number.isNaN(cycle) || cycle < 1 || cycle > 60) {
    return false;
  }
  if (!state.duration || Number.isNaN(duration) || duration < 1 || duration > 60) {
    return false;
  }
  if (!state.bleReportSwitch && !state.independentDataReport) {
    return false;
  }
  return true;
}

/** 对齐 MKSMParkSettingsPageModel configDataWithSucBlock */
export async function configParkSettings(state: ParkSettingsState): Promise<void> {
  if (!validateParkSettings(state)) {
    throw new Error(
      'Opps！Save failed. Please check the input characters and try again.',
    );
  }
  await ensureBle();

  const run = async (msg: string, fn: () => Promise<void>) => {
    try {
      await fn();
      await new Promise<void>(r => setTimeout(r, 120));
    } catch (e) {
      const detail = apiErrorMessage(e);
      throw new Error(detail === 'Operation failed' ? msg : `${msg}: ${detail}`);
    }
  };

  await run('Config Detection Sensitivity Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingDetectionSensitivity(
        state.sensitivity + 1,
        s,
        f,
      ),
    ),
  );
  await run('Config Detection Alogorithms Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingDetectionAlogorithms(
        state.algorithms,
        s,
        f,
      ),
    ),
  );
  await run('Config Detection Cycle Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingDetectionCycle(
        parseInt(state.cycle, 10),
        s,
        f,
      ),
    ),
  );
  await run('Config Detection Confirmation Duration Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingDetectionConfirmationDuration(
        parseInt(state.duration, 10),
        s,
        f,
      ),
    ),
  );
  await run('Config Parking Detection Package Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.configParkingDetectionPackage(
        state.independentDataReport === 1,
        state.bleReportSwitch === 1,
        s,
        f,
      ),
    ),
  );
}

export async function runNoParkingCalibration(): Promise<void> {
  await ensureBle();
  await readStep('No Parking Calibration Error', () =>
    configPromise((s, f) =>
      MKSMInterfaceConfig.noParkingCalibrationWithSucBlock(s, f),
    ).then(() => ({})),
  );
}

export {apiErrorMessage, waitForBleReady};
