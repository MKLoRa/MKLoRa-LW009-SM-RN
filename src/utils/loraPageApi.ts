import {apiErrorMessage, msbRead, waitForBleIdle, waitForBleReady} from './mksmApi';

type ReadFn = (
  suc?: (data: {result: Record<string, unknown>}) => void,
  failed?: (e: Error) => void,
) => void;

const REGION_LABELS: Record<string, string> = {
  '0': 'AS923',
  '1': 'AU915',
  '2': 'CN470',
  '3': 'CN779',
  '4': 'EU433',
  '5': 'EU868',
  '6': 'KR920',
  '7': 'IN865',
  '8': 'US915',
  '9': 'RU864',
  '10': 'AS923-1',
  '11': 'AS923-2',
  '12': 'AS923-3',
  '13': 'AS923-4',
};

export type LoRaPageState = {
  networkStatus: string;
  connectionSummary: string;
};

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

/** 对齐 MKSMLoRaPageModel readDataWithSucBlock */
export async function readLoRaPageState(): Promise<LoRaPageState> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }

  const modemRes = await readStep('Read Modem Error', msbRead.lorawanModem);
  const regionRes = await readStep('Read Region Error', msbRead.lorawanRegion);
  const statusRes = await readStep(
    'Read Network Status Error',
    msbRead.lorawanNetworkStatus,
  );

  const modem = Number(modemRes.modem ?? 2) === 1 ? 'ABP' : 'OTAA';
  const regionKey = String(regionRes.region ?? '');
  const region = REGION_LABELS[regionKey] ?? regionKey;
  const networkStatus =
    Number(statusRes.status ?? 0) === 0 ? 'Connecting' : 'Connected';

  return {
    networkStatus,
    connectionSummary: `${modem}/${region}/ClassA`,
  };
}

export {apiErrorMessage, waitForBleReady};
