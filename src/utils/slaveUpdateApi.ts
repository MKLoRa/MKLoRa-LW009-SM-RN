import {Platform} from 'react-native';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import MKSMCentralManager from '../sdk/MKSMCentralManager';
import {getDecimalWithHex, hexStringFromData} from './BleHexUtils';
import {readFirmwareFileBytes} from '../native/MKSMNative';
import {
  apiErrorMessage,
  configPromise,
  waitForBleIdle,
  waitForBleReady,
} from './mksmApi';

const PACKAGE_SIZE = 128;
const SLAVE_UPDATE_RESULT_TIMEOUT_MS = 120_000;
/** 对齐 iOS 分包配置：避免 Android 连续写入过快导致从机丢包 */
const SLAVE_PACKET_DELAY_MS = Platform.OS === 'android' ? 50 : 20;
const POST_TRANSFER_DELAY_MS = 300;

async function ensureBle(): Promise<void> {
  await waitForBleIdle();
  if (!(await waitForBleReady())) {
    throw new Error('The current connection device is in disconnect');
  }
  await ensureLargeWriteMtu();
}

/** 128 字节固件包经 hex 编码后约 131 字节，需要足够 MTU */
async function ensureLargeWriteMtu(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  const device = MKSMCentralManager.shared().getPeripheral();
  if (!device) {
    return;
  }
  try {
    await device.requestMTU(247);
    await new Promise<void>(r => setTimeout(r, 250));
  } catch {
    /* best effort */
  }
}

function waitForSlaveUpdateResult(): Promise<string> {
  const central = MKSMCentralManager.shared();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      central.setProductionNotifyListener(null);
      reject(new Error('Slave update result timeout'));
    }, SLAVE_UPDATE_RESULT_TIMEOUT_MS);
    central.setProductionNotifyListener({
      onSlaveUpdateResult: result => {
        clearTimeout(timer);
        central.setProductionNotifyListener(null);
        resolve(result);
      },
    });
  });
}

async function startSlaveUpdate(
  hardware: number,
  software: number,
  deviceModel: number,
  totalLength: number,
  crc: number,
): Promise<void> {
  await configPromise((s, f) =>
    MKSMInterfaceConfig.slaveStartUpdateWithHardware(
      hardware & 0xff,
      software & 0xff,
      deviceModel & 0xff,
      totalLength >>> 0,
      crc >>> 0,
      s,
      f,
    ),
  );
}

async function sendSlavePackage(data: Uint8Array): Promise<void> {
  const hex = hexStringFromData(data);
  await configPromise((s, f) =>
    MKSMInterfaceConfig.sendSlaveUpdateFileData(hex, s, f),
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** 对齐 MKSMSlaveUpdateModel updateWithFileUrl */
export async function updateSlaveFirmware(
  fileName: string,
  filePath?: string,
  handlers?: {onTransferComplete?: () => void},
): Promise<void> {
  if (!fileName.trim()) {
    throw new Error('The url is invalid!');
  }

  const zipData = await readFirmwareFileBytes(fileName, filePath);
  if (!zipData.length) {
    throw new Error('Dfu upgrade failure!');
  }

  await ensureBle();

  const tempInfo = hexStringFromData(zipData.subarray(80, 83));
  const totalByteLen = zipData.length;
  const deviceModel = getDecimalWithHex(tempInfo, 0, 2);
  const software = getDecimalWithHex(tempInfo, 2, 2);
  const hardware = getDecimalWithHex(tempInfo, 4, 2);

  let crc = 0;
  for (let i = 0; i < totalByteLen; i++) {
    crc = (crc + zipData[i]) >>> 0;
  }

  if (__DEV__) {
    console.log('[slaveUpdateApi] meta', {
      deviceModel,
      software,
      hardware,
      totalByteLen,
      crc,
      crcHex: (crc >>> 0).toString(16),
    });
  }

  try {
    await startSlaveUpdate(
      hardware,
      software,
      deviceModel,
      totalByteLen,
      crc,
    );

    const totalPackage = Math.ceil(totalByteLen / PACKAGE_SIZE);
    for (let i = 0; i < totalPackage; i++) {
      const offset = i * PACKAGE_SIZE;
      const needLen =
        i === totalPackage - 1 ? totalByteLen - offset : PACKAGE_SIZE;
      await sendSlavePackage(zipData.subarray(offset, offset + needLen));
      if (i < totalPackage - 1) {
        await sleep(SLAVE_PACKET_DELAY_MS);
      }
    }

    handlers?.onTransferComplete?.();
    await sleep(POST_TRANSFER_DELAY_MS);
    const result = await waitForSlaveUpdateResult();
    if (__DEV__) {
      console.log('[slaveUpdateApi] result', result);
    }
    if (Number(result) !== 1) {
      throw new Error(
        `Opps!Slave DFU Failed. Please try again! (result=${result})`,
      );
    }
  } catch (e) {
    MKSMCentralManager.shared().setProductionNotifyListener(null);
    throw e;
  }
}

export function slaveUpdateErrorMessage(e: unknown): string {
  return apiErrorMessage(e);
}
