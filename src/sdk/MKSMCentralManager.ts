/**
 * MKSMCentralManager — BLE 中心管理（1:1 对齐 MKSMCentralManager.m / MKSMOperation.m / CBPeripheral+MKSMAdd.m）
 */

import {
  BleManager,
  Device,
  Characteristic,
  Subscription,
  State,
  ScanMode,
} from 'react-native-ble-plx';
import {PermissionsAndroid, Platform} from 'react-native';
import {
  binaryByHex,
  getDecimalWithHex,
  getDecimalStringWithHex,
  hexStringFromData,
  signedHexTurnString,
  stringToData,
} from '../utils/BleHexUtils';
import {
  CentralConnectStatus,
  CentralManagerStatus,
  PROTOCOL,
  ScannedDeviceModel,
} from './MKSMSDKDefines';
import {TaskOperationID} from './TaskOperationID';
import {
  mk_sm_contentKey,
  mk_sm_totalNumKey,
  parseReadDataWithCharacteristic,
  type TaskParseResult,
} from './MKSMFTaskAdopter';
import {clearDebuggerLogs} from '../utils/debuggerLogStorage';
import {getConnectedMacAddress} from '../utils/smSession';
import {buildPasswordCommand} from './protocol/CommandBuilder';
import {base64ToBytes, bytesToBase64, utf8Decode} from '../utils/base64';
import {
  extractSmServiceDataHex,
  getSmScanServiceFilter,
  parseSmServiceDataHex,
} from '../utils/smScanAdvertisement';

export const NOTIFICATIONS = {
  connectStateChanged: 'mk_sm_peripheralConnectStateChangedNotification',
  centralStateChanged: 'mk_sm_centralManagerStateChangedNotification',
  deviceDisconnectType: 'mk_sm_deviceDisconnectTypeNotification',
} as const;

export type SdkResponse = {msg: string; code: string; result: unknown};

type SuccessCallback = (data: SdkResponse) => void;
type FailedCallback = (error: Error) => void;

interface PendingOperation {
  operationID: TaskOperationID;
  successBlock?: SuccessCallback;
  failureBlock?: FailedCallback;
  packetChunks?: Uint8Array[];
  commandBlock?: () => Promise<void>;
  /** ee 分包配置：先按序写入多帧（间隔 50ms），再等待最终 notify */
  chunkedWrites?: string[];
}

export interface ScanDelegate {
  mk_sm_receiveDevice?: (device: ScannedDeviceModel) => void;
  mk_sm_startScan?: () => void;
  mk_sm_stopScan?: () => void;
}

export interface LogDelegate {
  mk_sm_receiveLog?: (log: string) => void;
}

export interface StorageDataDelegate {
  mk_sm_receiveStorageData?: (content: string) => void;
}

/** TabBar 层断开通知（对齐 MKMPTabBarController addNotifications） */
export interface TabBarDisconnectListener {
  onDisconnectType?: (type: string) => void;
  onConnectStateChanged?: () => void;
  onCentralStateChanged?: () => void;
}

/** AA06 从机通知（对齐 mk_sm_receiveSlaveUpdateResultNotification 等） */
export interface ProductionNotifyListener {
  onSlaveUpdateResult?: (result: string) => void;
  onNoParkingCalibrationResult?: (result: string) => void;
  onParkingDetectionTimes?: (times: string) => void;
}

function normalizeUuid(uuid: string): string {
  return uuid.replace(/-/g, '').toUpperCase();
}

function shortUuid(uuid: string): string {
  const n = normalizeUuid(uuid);
  return n.length >= 8 ? n.substring(4, 8) : n;
}

/** 配置时间等任务：设备应答 cmd 可能与请求 cmd 不同（如 69） */
function isConfigAckForCurrentOp(
  parsedOp: TaskOperationID,
  currentOp: TaskOperationID,
): boolean {
  if (parsedOp === currentOp) {
    return true;
  }
  return (
    currentOp === TaskOperationID.mk_sm_taskConfigDeviceTimeOperation &&
    (parsedOp === TaskOperationID.mk_sm_taskConfigDeviceTimeOperation ||
      parsedOp === TaskOperationID.mk_sm_taskConfigFilterByUIDStatusOperation)
  );
}

/** SM 配置应答 fallback：CMD → TaskOperationID（来自 MKSMFTaskAdopter parseCustomConfigData） */
const CONFIG_CMD_TO_TASK: Partial<Record<string, TaskOperationID>> = {
  '10': TaskOperationID.mk_sm_taskPowerOffOperation,
  '11': TaskOperationID.mk_sm_taskRestartDeviceOperation,
  '12': TaskOperationID.mk_sm_taskFactoryResetOperation,
  '13': TaskOperationID.mk_sm_taskConfigDeviceTimeOperation,
  '14': TaskOperationID.mk_sm_taskConfigTimeZoneOperation,
  '1b': TaskOperationID.mk_sm_taskConfigShutdownPayloadStatusOperation,
  '1c': TaskOperationID.mk_sm_taskConfigLowPowerPayloadStatusOperation,
  '1d': TaskOperationID.mk_sm_taskConfigHeartbeatIntervalOperation,
  '1e': TaskOperationID.mk_sm_taskConfigParkingDetectionPackageOperation,
  '1f': TaskOperationID.mk_sm_taskConfigBlePositioningTimeoutOperation,
  '20': TaskOperationID.mk_sm_taskConfigBlePositioningNumberOfMacOperation,
  '30': TaskOperationID.mk_sm_taskConfigNeedPasswordOperation,
  '31': TaskOperationID.mk_sm_taskConfigPasswordOperation,
  '32': TaskOperationID.mk_sm_taskConfigBroadcastTimeoutOperation,
  '33': TaskOperationID.mk_sm_taskConfigTxPowerOperation,
  '34': TaskOperationID.mk_sm_taskConfigDeviceNameOperation,
  '35': TaskOperationID.mk_sm_taskConfigAdvIntervalOperation,
  '3a': TaskOperationID.mk_sm_taskNoParkingCalibrationOperation,
  '3d': TaskOperationID.mk_sm_taskReadParkingDetectionTimesOperation,
  '3f': TaskOperationID.mk_sm_taskConfigParkingDetectionSensitivityOperation,
  '40': TaskOperationID.mk_sm_taskConfigParkingDetectionAlogorithmsOperation,
  '41': TaskOperationID.mk_sm_taskConfigParkingDetectionCycleOperation,
  '42': TaskOperationID.mk_sm_taskConfigParkingDetectionConfirmationDurationOperation,
  '43': TaskOperationID.mk_sm_taskConfigParkingDetectionThresholdOperation,
  '44': TaskOperationID.mk_sm_taskConfigParkingSlotTypeOperation,
  '45': TaskOperationID.mk_sm_taskConfigSelfCalibrationSwitchOperation,
  '46': TaskOperationID.mk_sm_taskConfigSelfCalibrationTriggerValueOperation,
  '47': TaskOperationID.mk_sm_taskConfigSelfCalibrationDelayTimeOperation,
  '49': TaskOperationID.mk_sm_taskConfigParkingSystemLogsOperation,
  '51': TaskOperationID.mk_sm_taskConfigRssiFilterValueOperation,
  '52': TaskOperationID.mk_sm_taskConfigFilterRelationshipOperation,
  '53': TaskOperationID.mk_sm_taskConfigFilterByMacPreciseMatchOperation,
  '54': TaskOperationID.mk_sm_taskConfigFilterByMacReverseFilterOperation,
  '55': TaskOperationID.mk_sm_taskConfigFilterMACAddressListOperation,
  '56': TaskOperationID.mk_sm_taskConfigFilterByAdvNamePreciseMatchOperation,
  '57': TaskOperationID.mk_sm_taskConfigFilterByAdvNameReverseFilterOperation,
  '5a': TaskOperationID.mk_sm_taskConfigFilterByBeaconStatusOperation,
  '5b': TaskOperationID.mk_sm_taskConfigFilterByBeaconMajorOperation,
  '5c': TaskOperationID.mk_sm_taskConfigFilterByBeaconMinorOperation,
  '5d': TaskOperationID.mk_sm_taskConfigFilterByBeaconUUIDOperation,
  '5e': TaskOperationID.mk_sm_taskConfigFilterByUIDStatusOperation,
  '5f': TaskOperationID.mk_sm_taskConfigFilterByUIDNamespaceIDOperation,
  '60': TaskOperationID.mk_sm_taskConfigFilterByUIDInstanceIDOperation,
  '61': TaskOperationID.mk_sm_taskConfigFilterByURLStatusOperation,
  '62': TaskOperationID.mk_sm_taskConfigFilterByURLContentOperation,
  '63': TaskOperationID.mk_sm_taskConfigFilterByTLMStatusOperation,
  '64': TaskOperationID.mk_sm_taskConfigFilterByTLMVersionOperation,
  '65': TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconStatusOperation,
  '66': TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMajorOperation,
  '67': TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconMinorOperation,
  '68': TaskOperationID.mk_sm_taskConfigFilterByBXPBeaconUUIDOperation,
  '69': TaskOperationID.mk_sm_taskConfigFilterByBXPDeviceInfoStatusOperation,
  '6a': TaskOperationID.mk_sm_taskConfigBXPAccFilterStatusOperation,
  '6b': TaskOperationID.mk_sm_taskConfigBXPTHFilterStatusOperation,
  '6c': TaskOperationID.mk_sm_taskConfigFilterByBXPButtonStatusOperation,
  '6d': TaskOperationID.mk_sm_taskConfigFilterByBXPButtonAlarmStatusOperation,
  '6e': TaskOperationID.mk_sm_taskConfigFilterByBXPTagIDStatusOperation,
  '6f': TaskOperationID.mk_sm_taskConfigPreciseMatchTagIDStatusOperation,
  '70': TaskOperationID.mk_sm_taskConfigReverseFilterTagIDStatusOperation,
  '71': TaskOperationID.mk_sm_taskConfigFilterBXPTagIDListOperation,
  '72': TaskOperationID.mk_sm_taskConfigFilterByPirStatusOperation,
  '73': TaskOperationID.mk_sm_taskConfigFilterByPirDetectionStatusOperation,
  '74': TaskOperationID.mk_sm_taskConfigFilterByPirSensorSensitivityOperation,
  '75': TaskOperationID.mk_sm_taskConfigFilterByPirDoorStatusOperation,
  '76': TaskOperationID.mk_sm_taskConfigFilterByPirDelayResponseStatusOperation,
  '77': TaskOperationID.mk_sm_taskConfigFilterByPirMajorOperation,
  '78': TaskOperationID.mk_sm_taskConfigFilterByPirMinorOperation,
  '79': TaskOperationID.mk_sm_taskConfigFilterByOtherStatusOperation,
  '7a': TaskOperationID.mk_sm_taskConfigFilterByOtherRelationshipOperation,
  '7b': TaskOperationID.mk_sm_taskConfigFilterByOtherConditionsOperation,
  '91': TaskOperationID.mk_sm_taskConfigRegionOperation,
  '92': TaskOperationID.mk_sm_taskConfigModemOperation,
  '93': TaskOperationID.mk_sm_taskConfigDEVEUIOperation,
  '94': TaskOperationID.mk_sm_taskConfigAPPEUIOperation,
  '95': TaskOperationID.mk_sm_taskConfigAPPKEYOperation,
  '96': TaskOperationID.mk_sm_taskConfigDEVADDROperation,
  '97': TaskOperationID.mk_sm_taskConfigAPPSKEYOperation,
  '98': TaskOperationID.mk_sm_taskConfigNWKSKEYOperation,
  '99': TaskOperationID.mk_sm_taskConfigCHValueOperation,
  '9a': TaskOperationID.mk_sm_taskConfigDRValueOperation,
  '9b': TaskOperationID.mk_sm_taskConfigUplinkStrategyOperation,
  '9c': TaskOperationID.mk_sm_taskConfigDutyCycleStatusOperation,
  '9d': TaskOperationID.mk_sm_taskConfigLorawanADRACKLimitOperation,
  '9e': TaskOperationID.mk_sm_taskConfigLorawanADRACKDelayOperation,
  '9f': TaskOperationID.mk_sm_taskConfigTimeSyncIntervalOperation,
  'a0': TaskOperationID.mk_sm_taskConfigNetworkCheckIntervalOperation,
  'a1': TaskOperationID.mk_sm_taskConfigHeartbeatPayloadOperation,
  'a2': TaskOperationID.mk_sm_taskConfigParkingInfoPayloadOperation,
  'a3': TaskOperationID.mk_sm_taskConfigBeaconPayloadOperation,
  'a4': TaskOperationID.mk_sm_taskConfigLowPowerPayloadOperation,
  'a5': TaskOperationID.mk_sm_taskConfigShutDownPayloadOperation,
  'a6': TaskOperationID.mk_sm_taskConfigEventPayloadOperation,
  'b0': TaskOperationID.mk_sm_taskSlaveStartUpdateOperation,
  'b1': TaskOperationID.mk_sm_taskSendSlaveUpdateFileDataOperation,
};
class MKSMCentralManager {
  private static instance: MKSMCentralManager | null = null;
  private manager = new BleManager();
  private connectedDevice: Device | null = null;
  private subscriptions: Subscription[] = [];
  private deviceDisconnectedSub: Subscription | null = null;
  private passwordChar: Characteristic | null = null;
  /** AA02 sm_custom（用户协议） */
  private customChar: Characteristic | null = null;
  private logChar: Characteristic | null = null;
  private storageChar: Characteristic | null = null;
  private disconnectChar: Characteristic | null = null;
  /** AA06 sm_slave（从机产测/升级通知） */
  private productionChar: Characteristic | null = null;
  /** 180A 设备信息 */
  private manufacturerChar: Characteristic | null = null;
  private deviceModelChar: Characteristic | null = null;
  private hardwareChar: Characteristic | null = null;
  private softwareChar: Characteristic | null = null;
  private firmwareChar: Characteristic | null = null;
  /** sb_*NotifySuccessKey */
  private notifyReady = {password: false, disconnect: false, custom: false};
  /** MKBLEBaseCentralManager readyToCommunication（notify 就绪，密码之前） */
  private bleReady = false;
  private logSubscription: Subscription | null = null;
  private storageSubscription: Subscription | null = null;
  private operationQueue: PendingOperation[] = [];
  private currentOperation: PendingOperation | null = null;
  private operationTimer: ReturnType<typeof setInterval> | null = null;
  private receiveTimerCount = 0;
  /** 当前任务是否已收到应答（防止 notify 早于 write 完成时提前启动下一任务） */
  private opFinished = false;
  private opWaitResolve: (() => void) | null = null;
  private opWaitReject: ((e: Error) => void) | null = null;
  /** 密码验证专用（对齐 MPCentralManager / PIRCentralManager，不走 operation 队列） */
  private passwordResolve: ((ok: boolean) => void) | null = null;
  private bleState: State = State.Unknown;
  private isScanning = false;
  /** Android：跨回调合并 AA13 serviceData */
  private scanServiceDataCache = new Map<string, Record<string, unknown>>();
  private scanAa13Cache = new Map<string, Uint8Array>();

  connectStatus: CentralConnectStatus = CentralConnectStatus.Unknown;
  delegate?: ScanDelegate;
  logDelegate?: LogDelegate;
  storageDataDelegate?: StorageDataDelegate;
  /** 对齐 iOS notifyLogData：为 false 时不向上层派发日志 */
  private logNotifyEnabled = false;
  private storageNotifyEnabled = false;
  disconnectTypeCallback?: (type: string) => void;
  private tabBarDisconnectListener: TabBarDisconnectListener | null = null;
  private productionNotifyListener: ProductionNotifyListener | null = null;
  private disconnectTypeNotified = false;
  private suppressConnectStateAlert = false;
  private suppressDisconnectAlertsForDfu = false;

  constructor() {
    this.attachBleStateListener();
  }

  private attachBleStateListener(): void {
    this.manager.onStateChange(state => {
      const prev = this.bleState;
      this.bleState = state;
      // 仅连接中由 PoweredOn 变为不可用才提示（避免启动时 Unknown/Resetting 误弹窗）
      if (
        prev === State.PoweredOn &&
        state !== State.PoweredOn &&
        this.connectStatus === CentralConnectStatus.Connected
      ) {
        this.tabBarDisconnectListener?.onCentralStateChanged?.();
      }
    }, true);
  }

  setTabBarDisconnectListener(listener: TabBarDisconnectListener | null): void {
    this.tabBarDisconnectListener = listener;
  }

  setProductionNotifyListener(listener: ProductionNotifyListener | null): void {
    this.productionNotifyListener = listener;
  }

  suppressNextConnectStateAlert(): void {
    this.suppressConnectStateAlert = true;
  }

  prepareForDfuTeardown(): void {
    this.suppressDisconnectAlertsForDfu = true;
    this.suppressNextConnectStateAlert();
  }

  /**
   * Android DFU 前释放 ble-plx（对齐原生：先断连再交给 Nordic 独占 GATT）。
   * cancelConnection 不足以释放控制器上的连接句柄，必须 destroy BleManager。
   */
  async teardownBleForDfu(): Promise<void> {
    this.prepareForDfuTeardown();
    this.stopScan();
    this.stopReceiveTimer();
    await this.disconnect();
    try {
      await this.manager.destroy();
    } catch {
      /* ignore */
    }
    if (Platform.OS === 'android') {
      await new Promise<void>(r => setTimeout(r, 500));
    }
    this.manager = new BleManager();
    this.attachBleStateListener();
  }

  /** Android：Nordic DFU 启动前释放 ble-plx GATT，避免 GATT CONN TIMEOUT / MTU 冲突 */
  async disconnectForDfu(): Promise<void> {
    await this.teardownBleForDfu();
  }

  clearDisconnectTypeNotified(): void {
    this.disconnectTypeNotified = false;
  }

  private notifyDisconnectType(type: string): void {
    this.disconnectTypeNotified = true;
    this.disconnectTypeCallback?.(type);
    this.tabBarDisconnectListener?.onDisconnectType?.(type);
  }

  private notifyConnectStateChangedIfNeeded(): void {
    if (this.suppressDisconnectAlertsForDfu) {
      this.suppressDisconnectAlertsForDfu = false;
      this.suppressConnectStateAlert = false;
      return;
    }
    if (this.suppressConnectStateAlert || this.disconnectTypeNotified) {
      this.suppressConnectStateAlert = false;
      return;
    }
    this.tabBarDisconnectListener?.onConnectStateChanged?.();
    this.suppressConnectStateAlert = false;
  }

  private attachDeviceDisconnectMonitor(device: Device): void {
    this.deviceDisconnectedSub?.remove();
    this.deviceDisconnectedSub = device.onDisconnected(() => {
      void this.handleUnexpectedDisconnect();
    });
  }

  private clearConnectionResources(): void {
    this.stopReceiveTimer();
    const disconnectErr = new Error('Device disconnected');
    const activeOp = this.currentOperation;
    const queuedOps = this.operationQueue.splice(0);
    if (activeOp) {
      activeOp.failureBlock?.(disconnectErr);
    }
    for (const op of queuedOps) {
      op.failureBlock?.(disconnectErr);
    }
    this.opFinished = true;
    this.opWaitReject?.(disconnectErr);
    this.opWaitResolve = null;
    this.opWaitReject = null;
    this.passwordResolve = null;
    this.deviceDisconnectedSub?.remove();
    this.deviceDisconnectedSub = null;
    this.subscriptions.forEach(s => s.remove());
    this.subscriptions = [];
    this.currentOperation = null;
    this.bleReady = false;
    this.notifyReady = {password: false, disconnect: false, custom: false};
    this.connectedDevice = null;
    this.passwordChar = null;
    this.customChar = null;
    this.disconnectChar = null;
    this.productionChar = null;
    this.logChar = null;
    this.storageChar = null;
    this.manufacturerChar = null;
    this.deviceModelChar = null;
    this.hardwareChar = null;
    this.softwareChar = null;
    this.firmwareChar = null;
    this.logSubscription?.remove();
    this.logSubscription = null;
    this.logNotifyEnabled = false;
    this.storageSubscription?.remove();
    this.storageSubscription = null;
    this.storageNotifyEnabled = false;
    this.connectStatus = CentralConnectStatus.Disconnect;
  }

  private async handleUnexpectedDisconnect(): Promise<void> {
    if (this.connectStatus === CentralConnectStatus.Disconnect) {
      return;
    }
    const shouldNotify =
      this.connectStatus === CentralConnectStatus.Connected;
    const mac = getConnectedMacAddress();
    if (mac) {
      await clearDebuggerLogs(mac);
    }
    this.clearConnectionResources();
    if (shouldNotify) {
      this.notifyConnectStateChangedIfNeeded();
    }
  }

  static shared(): MKSMCentralManager {
    if (!MKSMCentralManager.instance) {
      MKSMCentralManager.instance = new MKSMCentralManager();
    }
    return MKSMCentralManager.instance;
  }

  static sharedDealloc(): void {
    const inst = MKSMCentralManager.instance;
    if (!inst) {
      return;
    }
    MKSMCentralManager.instance = null;
    if (Platform.OS === 'android') {
      void inst.teardownBleForDfu();
      return;
    }
    inst.prepareForDfuTeardown();
    inst.stopScan();
    void inst.disconnect();
  }

  centralStatus(): CentralManagerStatus {
    return this.bleState === State.PoweredOn
      ? CentralManagerStatus.Enable
      : CentralManagerStatus.Unable;
  }

  getPeripheral(): Device | null {
    return this.connectedDevice;
  }

  /** 对齐 MKBLEBaseCentralManager readyToCommunication（notify 就绪即可发任务） */
  isReadyToCommunicate(): boolean {
    return (
      this.bleReady &&
      this.connectedDevice !== null &&
      this.customChar !== null
    );
  }

  async requestPermissions(): Promise<boolean> {
    if (Platform.OS !== 'android') {
      return true;
    }
    const granted = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    return Object.values(granted).every(
      v => v === PermissionsAndroid.RESULTS.GRANTED,
    );
  }

  /** 等待蓝牙就绪（参考 MKBXPBDBleManager.state / onStateChange） */
  async ensureBluetoothReady(): Promise<boolean> {
    const current = await this.manager.state();
    this.bleState = current;
    if (current === State.PoweredOn) {
      return true;
    }
    if (Platform.OS === 'android') {
      try {
        await this.manager.enable();
      } catch {
        /* ignore */
      }
    }
    return new Promise(resolve => {
      const timeout = setTimeout(() => {
        sub.remove();
        resolve(false);
      }, 12000);
      const sub = this.manager.onStateChange(state => {
        this.bleState = state;
        if (state === State.PoweredOn) {
          clearTimeout(timeout);
          sub.remove();
          resolve(true);
        }
      }, true);
    });
  }

  async startScan(): Promise<void> {
    const permitted = await this.requestPermissions();
    if (!permitted) {
      return;
    }
    const ready = await this.ensureBluetoothReady();
    if (!ready) {
      return;
    }
    if (this.isScanning) {
      this.manager.stopDeviceScan();
    }
    this.isScanning = true;
    this.delegate?.mk_sm_startScan?.();

    // 对齐 MKSMCentralManager.m startScan → scanForPeripheralsWithServices:AA13
    const serviceFilter = getSmScanServiceFilter();
    console.log('[SMScan] scan filter=', serviceFilter.join(','));

    this.manager.startDeviceScan(
      serviceFilter,
      Platform.OS === 'android'
        ? {allowDuplicates: true, scanMode: ScanMode.LowLatency}
        : {allowDuplicates: true},
      (error, device) => {
        if (error) {
          console.log('[SMScan] scan callback ERROR:', error.message);
          return;
        }
        if (!device) {
          return;
        }
        const model = this.parseAdvertisement(device);
        if (model) {
          this.delegate?.mk_sm_receiveDevice?.(model);
        }
      },
    );
  }

  stopScan(): void {
    if (!this.isScanning) {
      return;
    }
    this.isScanning = false;
    this.scanServiceDataCache.clear();
    this.scanAa13Cache.clear();
    this.manager.stopDeviceScan();
    this.delegate?.mk_sm_stopScan?.();
  }

  private mergeDeviceServiceData(device: Device): Record<string, unknown> | null {
    const incoming = device.serviceData as Record<string, unknown> | null;
    if (incoming && Object.keys(incoming).length > 0) {
      const prev = this.scanServiceDataCache.get(device.id) ?? {};
      this.scanServiceDataCache.set(device.id, {...prev, ...incoming});
    }
    const cached = this.scanServiceDataCache.get(device.id);
    return cached && Object.keys(cached).length > 0 ? cached : null;
  }

  private extractAdvContentHex(device: Device): string | null {
    const mergedServiceData = this.mergeDeviceServiceData(device);
    const cached = this.scanAa13Cache.get(device.id) ?? null;
    let content = extractSmServiceDataHex(device, cached, mergedServiceData);
    if (content) {
      const bytes = stringToData(content);
      if (bytes.length === PROTOCOL.ADV_PAYLOAD_LEN) {
        this.scanAa13Cache.set(device.id, bytes);
      }
    }
    return content;
  }

  private parseAdvertisement(device: Device): ScannedDeviceModel | null {
    const rssi = device.rssi;
    if (rssi == null || rssi === 127) {
      return null;
    }

    const content = this.extractAdvContentHex(device);
    if (!content || content.length !== PROTOCOL.ADV_CONTENT_HEX_LEN) {
      return null;
    }

    const parsed = parseSmServiceDataHex(content);
    if (!parsed) {
      return null;
    }

    const deviceName = device.localName ?? '';
    const txPower =
      typeof device.txPowerLevel === 'number' ? device.txPowerLevel : 0;

    return {
      id: device.id,
      rssi,
      deviceName,
      connectable: device.isConnectable ?? true,
      txPower,
      ...parsed,
    };
  }

  async connectPeripheral(deviceId: string, password?: string): Promise<Device> {
    this.suppressNextConnectStateAlert();
    this.stopScan();
    this.stopReceiveTimer();
    this.operationQueue = [];
    this.currentOperation = null;
    this.opFinished = true;
    this.passwordResolve = null;
    try {
      this.connectStatus = CentralConnectStatus.Connecting;
      if (this.connectedDevice?.id !== deviceId) {
        await this.disconnect();
      }
      this.connectedDevice = await this.manager.connectToDevice(deviceId, {
        timeout: 15000,
      });
      await this.connectedDevice.discoverAllServicesAndCharacteristics();
      if (Platform.OS === 'android') {
        try {
          await this.connectedDevice.requestMTU(247);
        } catch {
          /* ignore */
        }
        await new Promise<void>(r => setTimeout(r, 150));
      }
      await this.setupCharacteristics();
      this.bleReady = true;

      if (password && password.length === 8) {
        const ok = await this.sendPasswordToDevice(password);
        if (!ok) {
          throw new Error('Password Error');
        }
      }

      // Android：密码 AA00 应答与 AA02 首包配置之间需间隔，否则时间同步 notify 易丢
      if (Platform.OS === 'android') {
        await new Promise<void>(r => setTimeout(r, 500));
      }

      this.connectStatus = CentralConnectStatus.Connected;
      this.clearDisconnectTypeNotified();
      // 连接流程开始时 suppress 用于屏蔽 intentional disconnect；成功后须恢复，否则首次意外断连不弹窗
      this.suppressConnectStateAlert = false;
      this.attachDeviceDisconnectMonitor(this.connectedDevice);
      return this.connectedDevice;
    } catch (e) {
      this.connectStatus = CentralConnectStatus.ConnectedFailed;
      await this.disconnect();
      throw e instanceof Error ? e : new Error(String(e));
    }
  }

  private sbConnectSuccess(): boolean {
    if (
      !this.notifyReady.password ||
      !this.notifyReady.disconnect ||
      !this.notifyReady.custom
    ) {
      return false;
    }
    return (
      this.manufacturerChar != null &&
      this.deviceModelChar != null &&
      this.hardwareChar != null &&
      this.softwareChar != null &&
      this.firmwareChar != null &&
      this.passwordChar != null &&
      this.disconnectChar != null &&
      this.customChar != null &&
      this.logChar != null &&
      this.productionChar != null
    );
  }

  private async setupCharacteristics(): Promise<void> {
    if (!this.connectedDevice) {
      return;
    }
    this.passwordChar = null;
    this.customChar = null;
    this.disconnectChar = null;
    this.productionChar = null;
    this.logChar = null;
    this.storageChar = null;
    this.manufacturerChar = null;
    this.deviceModelChar = null;
    this.hardwareChar = null;
    this.softwareChar = null;
    this.firmwareChar = null;
    this.notifyReady = {password: false, disconnect: false, custom: false};

    const services = await this.connectedDevice.services();
    for (const service of services) {
      const serviceShort = shortUuid(service.uuid);
      const chars = await service.characteristics();
      for (const char of chars) {
        const short = shortUuid(char.uuid);
        if (serviceShort === PROTOCOL.DIS_SERVICE) {
          if (short === '2A29') {
            this.manufacturerChar = char;
          } else if (short === '2A24') {
            this.deviceModelChar = char;
          } else if (short === '2A27') {
            this.hardwareChar = char;
          } else if (short === '2A28') {
            this.softwareChar = char;
          } else if (short === '2A26') {
            this.firmwareChar = char;
          }
          continue;
        }
        if (serviceShort !== PROTOCOL.SERVICE_CUSTOM) {
          continue;
        }
        if (short === PROTOCOL.CHAR_PASSWORD) {
          this.passwordChar = char;
          // 对齐原生 setNotifyValue:YES；不依赖 isNotifiable（Android ble-plx 常为 false）
          await this.enableCharacteristicNotify(char, short, data => {
            this.handlePasswordNotify(data);
          });
        } else if (short === PROTOCOL.CHAR_CUSTOM) {
          this.customChar = char;
          await this.enableCharacteristicNotify(char, short, data => {
            this.onOperationCharacteristicNotify(short, data);
          });
        } else if (short === PROTOCOL.CHAR_LOG) {
          this.logChar = char;
        } else if (short === PROTOCOL.CHAR_PRODUCTION) {
          this.productionChar = char;
          await this.enableCharacteristicNotify(char, short, data => {
            this.handleProductionNotify(data);
          });
        } else if (short === PROTOCOL.CHAR_DISCONNECT) {
          this.disconnectChar = char;
          await this.enableCharacteristicNotify(char, short, data => {
            this.onCentralManagerNotify(short, data);
          });
        }
      }
    }

    if (!this.customChar) {
      throw new Error('AA02 characteristic not found');
    }

    await this.waitForSbConnectSuccess();
  }

  /** 对齐 didUpdateNotificationStateForCharacteristic → sb_updateCurrentNotifySuccess */
  private markNotifyReady(shortUuid: string): void {
    if (shortUuid === PROTOCOL.CHAR_PASSWORD) {
      this.notifyReady.password = true;
    } else if (shortUuid === PROTOCOL.CHAR_DISCONNECT) {
      this.notifyReady.disconnect = true;
    } else if (shortUuid === PROTOCOL.CHAR_CUSTOM) {
      this.notifyReady.custom = true;
    }
  }

  private async enableCharacteristicNotify(
    char: Characteristic,
    charShort: string,
    onData: (data: Uint8Array) => void,
  ): Promise<void> {
    const sub = char.monitor((err, c) => {
      if (err) {
        return;
      }
      this.markNotifyReady(charShort);
      if (c?.value) {
        onData(base64ToBytes(c.value));
      }
    });
    this.subscriptions.push(sub);

    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if (char.isNotifying) {
        this.markNotifyReady(charShort);
        return;
      }
      await new Promise<void>(r => setTimeout(r, 100));
      try {
        if (!this.connectedDevice) {
          break;
        }
        const chars = await this.connectedDevice.characteristicsForService(
          char.serviceUUID,
        );
        const refreshed = chars.find(
          (c: Characteristic) => shortUuid(c.uuid) === charShort,
        );
        if (refreshed?.isNotifying) {
          this.markNotifyReady(charShort);
          return;
        }
      } catch {
        /* retry */
      }
    }
    // Android ble-plx 有时 isNotifying 不翻转，monitor 已建立则视为就绪
    this.markNotifyReady(charShort);
  }

  private updateNotifyReadyFlags(chars: Characteristic[]): void {
    for (const char of chars) {
      if (!char.isNotifying) {
        continue;
      }
      this.markNotifyReady(shortUuid(char.uuid));
    }
  }

  /** 对齐 pb_connectSuccess：AA00/01/04 notify 确认 + DIS + log/custom 特征就绪 */
  private async waitForSbConnectSuccess(): Promise<void> {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (this.sbConnectSuccess()) {
        return;
      }
      await new Promise<void>(r => setTimeout(r, 100));
      if (!this.connectedDevice) {
        throw new Error('Device disconnected');
      }
      try {
        const services = await this.connectedDevice.services();
        for (const service of services) {
          this.updateNotifyReadyFlags(await service.characteristics());
        }
      } catch {
        /* retry */
      }
    }
    throw new Error('Notify enable timeout');
  }

  /** 对齐 MKSMCentralManager AA06 从机通知 */
  private handleProductionNotify(data: Uint8Array): void {
    const hex = hexStringFromData(data);
    if (__DEV__) {
      console.log('[MKSMCentralManager] AA06 notify:', hex);
    }
    if (hex.length < 6) {
      return;
    }
    const cmd = hex.substring(4, 6);
    if (cmd === 'd1') {
      const result = this.parseSlaveUpdateResult(hex);
      if (result != null) {
        this.productionNotifyListener?.onSlaveUpdateResult?.(result);
      }
      return;
    }
    if (cmd === 'd2') {
      const result = getDecimalStringWithHex(hex, 8, 2);
      this.productionNotifyListener?.onNoParkingCalibrationResult?.(result);
      return;
    }
    if (cmd === 'd3') {
      const times = getDecimalStringWithHex(hex, 8, 2);
      this.productionNotifyListener?.onParkingDetectionTimes?.(times);
    }
  }

  /** 解析 AA06 d1 从机升级结果（兼容 ed01d101 / ed01d10101 等帧长） */
  private parseSlaveUpdateResult(hex: string): string | null {
    if (hex.length >= 10) {
      return getDecimalStringWithHex(hex, 8, 2);
    }
    if (hex.length >= 8) {
      return getDecimalStringWithHex(hex, 6, 2);
    }
    return null;
  }

  /** 对齐 MKSMCentralManager didUpdateValue：AA01 断开类型（不进 operation 队列） */
  private onCentralManagerNotify(shortUuid: string, data: Uint8Array): void {
    if (shortUuid === PROTOCOL.CHAR_DISCONNECT) {
      const hex = hexStringFromData(data);
      if (hex.length >= 10) {
        this.notifyDisconnectType(hex.substring(8, 10));
      }
    }
  }

  /** AA00 密码应答：直接解析 hex（对齐 MKSMTaskAdopter.m / 协议 ED 01 01 01 00|01） */
  private handlePasswordNotify(data: Uint8Array): void {
    const hex = hexStringFromData(data);
    let state = '';
    if (hex.length >= 10) {
      state = hex.substring(8, 10);
    }
    if (__DEV__) {
      console.log('[MKSMCentralManager] AA00 notify:', hex, 'state:', state);
    }
    if (!this.passwordResolve) {
      return;
    }
    if (state === '01' || state === '00') {
      const resolve = this.passwordResolve;
      this.passwordResolve = null;
      resolve(state === '01');
    }
  }

  private feedCustomCharacteristicBytes(data: Uint8Array): void {
    if (!data.length || this.opFinished) {
      return;
    }
    this.onOperationCharacteristicNotify(PROTOCOL.CHAR_CUSTOM, data);
  }

  /** AA02 notify 不稳定时，写后 read 轮询应答（对齐 SB/MP RN 兜底） */
  private async writeToCustomCharacteristic(commandData: string): Promise<void> {
    const char = this.customChar;
    if (!char) {
      throw new Error('Characteristic error');
    }
    const bytes = stringToData(commandData);
    // 对齐原生：仅 writeWithResponse，应答只走 AA02 notify（不在写后 read 轮询，Android 上 read 会干扰 notify）
    if (char.isWritableWithResponse) {
      await char.writeWithResponse(bytesToBase64(bytes));
      return;
    }
    if (char.isWritableWithoutResponse) {
      await char.writeWithoutResponse(bytesToBase64(bytes));
      return;
    }
    throw new Error('Characteristic not writable');
  }

  /** 对齐 MKBLEBaseCentralManager didUpdateValue → executing operation（AA02） */
  private onOperationCharacteristicNotify(shortUuid: string, data: Uint8Array): void {
    const parsed = parseReadDataWithCharacteristic(shortUuid, data);
    if (!('operationID' in parsed)) {
      return;
    }

    if (!this.currentOperation) {
      return;
    }

    const operationID = this.resolveNotifyOperationId(parsed, data);
    if (__DEV__ && 'success' in parsed.result) {
      console.log(
        '[MKSMCentralManager] AA02 config notify:',
        hexStringFromData(data),
        operationID,
        parsed.result,
      );
    }
    if (
      this.currentOperation &&
      operationID !== this.currentOperation.operationID &&
      !('success' in parsed.result)
    ) {
      return;
    }
    // 配置应答：parser 已校验 ed01 帧；operationID 不一致时仍允许 success 回落到当前任务
    if (
      'success' in parsed.result &&
      this.currentOperation &&
      operationID !== this.currentOperation.operationID &&
      isConfigAckForCurrentOp(operationID, this.currentOperation.operationID)
    ) {
      this.dataParserReceivedData(
        this.currentOperation.operationID,
        parsed.result,
      );
      return;
    }
    this.dataParserReceivedData(operationID, parsed.result);
  }

  /** 配置应答若 parser 未识别 cmd，用 1 字节 CMD 映射当前任务 */
  private resolveNotifyOperationId(
    parsed: TaskParseResult,
    data: Uint8Array,
  ): TaskOperationID {
    if (!('operationID' in parsed)) {
      return TaskOperationID.mk_sm_defaultTaskOperationID;
    }
    let opId = parsed.operationID;
    if (
      opId !== TaskOperationID.mk_sm_defaultTaskOperationID ||
      !this.currentOperation ||
      !('success' in parsed.result)
    ) {
      return opId;
    }
    const hex = hexStringFromData(data);
    if (hex.length < 6 || !hex.startsWith('ed')) {
      return opId;
    }
    const cmd = hex.substring(4, 6);
    if (
      this.currentOperation.operationID ===
        TaskOperationID.mk_sm_taskConfigDeviceTimeOperation &&
      (cmd === '10' || cmd === '69')
    ) {
      return TaskOperationID.mk_sm_taskConfigDeviceTimeOperation;
    }
    const expected = CONFIG_CMD_TO_TASK[cmd];
    if (expected === this.currentOperation.operationID) {
      return expected;
    }
    return opId;
  }

  private dataParserReceivedData(
    operationID: TaskOperationID,
    returnData: Record<string, unknown>,
  ): void {
    if (!this.currentOperation || this.currentOperation.operationID !== operationID) {
      return;
    }
    this.receiveTimerCount = 0;
    const totalNum = returnData[mk_sm_totalNumKey];
    if (typeof totalNum === 'string' || typeof totalNum === 'number') {
      const chunk = returnData[mk_sm_contentKey];
      if (chunk instanceof Uint8Array) {
        this.currentOperation.packetChunks =
          this.currentOperation.packetChunks ?? [];
        this.currentOperation.packetChunks.push(chunk);
      }
      const expected = Number(totalNum);
      if ((this.currentOperation.packetChunks?.length ?? 0) >= expected) {
        this.completeOperation(null, this.currentOperation.packetChunks);
      }
      return;
    }
    this.completeOperation(null, returnData);
  }

  private async writePasswordBytes(
    char: Characteristic,
    bytes: Uint8Array,
  ): Promise<void> {
    const b64 = bytesToBase64(bytes);
    if (char.isWritableWithResponse) {
      await char.writeWithResponse(b64);
      return;
    }
    if (char.isWritableWithoutResponse) {
      await char.writeWithoutResponse(b64);
      return;
    }
    throw new Error('Password characteristic not writable');
  }

  /** 对齐 MKSMCentralManager.m sendPasswordToDevice（独立写 AA00 + 等 notify） */
  private sendPasswordToDevice(password: string): Promise<boolean> {
    const char = this.passwordChar;
    if (!char) {
      return Promise.reject(new Error('Password characteristic not found'));
    }
    const commandHex = buildPasswordCommand(password);
    const bytes = stringToData(commandHex);
    if (__DEV__) {
      console.log('[MKSMCentralManager] password TX:', commandHex);
    }

    return new Promise<boolean>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.passwordResolve = null;
        reject(new Error('Password Error'));
      }, 10000);

      this.passwordResolve = ok => {
        clearTimeout(timeout);
        this.passwordResolve = null;
        resolve(ok);
      };

      void (async () => {
        try {
          // notify 订阅就绪后再写密码，避免应答丢失
          await new Promise<void>(r => setTimeout(r, 200));
          const active = this.passwordChar;
          if (!active) {
            throw new Error('Password characteristic not found');
          }
          await this.writePasswordBytes(active, bytes);
        } catch (err) {
          clearTimeout(timeout);
          this.passwordResolve = null;
          reject(err instanceof Error ? err : new Error('Password Error'));
        }
      })();
    });
  }

  addTaskWithTaskID(
    operationID: TaskOperationID,
    commandData: string,
    successBlock?: SuccessCallback,
    failureBlock?: FailedCallback,
  ): void {
    if (!this.isReadyToCommunicate()) {
      failureBlock?.(new Error('The current connection device is in disconnect'));
      return;
    }
    if (!commandData) {
      failureBlock?.(new Error('The data sent to the device cannot be empty'));
      return;
    }
    const char = this.customChar;
    if (!char) {
      failureBlock?.(new Error('Characteristic error'));
      return;
    }
    const op: PendingOperation = {
      operationID,
      successBlock,
      failureBlock,
      commandBlock: async () => {
        await this.writeToCustomCharacteristic(commandData);
      },
    };
    this.enqueueOperation(op);
  }

  /**
   * ee 分包配置 Adv Name 列表：连发 chunkedWrites 后等待最终 notify
   */
  addChunkedConfigTask(
    operationID: TaskOperationID,
    chunkedWrites: string[],
    successBlock?: SuccessCallback,
    failureBlock?: FailedCallback,
  ): void {
    if (!this.isReadyToCommunicate()) {
      failureBlock?.(new Error('The current connection device is in disconnect'));
      return;
    }
    if (!chunkedWrites.length || !this.customChar) {
      failureBlock?.(new Error('Characteristic error'));
      return;
    }
    const op: PendingOperation = {
      operationID,
      successBlock,
      failureBlock,
      chunkedWrites,
      commandBlock: async () => {
        /* 数据已在 preflight 写入，此处只等待 notify */
      },
    };
    this.enqueueOperation(op);
  }

  private async writeCommandHex(commandData: string): Promise<void> {
    await this.writeToCustomCharacteristic(commandData);
  }

  private getCachedDisCharacteristic(shortUuidKey: string): Characteristic | null {
    switch (shortUuidKey) {
      case '2A24':
        return this.deviceModelChar;
      case '2A26':
        return this.firmwareChar;
      case '2A27':
        return this.hardwareChar;
      case '2A28':
        return this.softwareChar;
      case '2A29':
        return this.manufacturerChar;
      default:
        return null;
    }
  }

  addReadTaskWithTaskID(
    operationID: TaskOperationID,
    characteristicUuid: string,
    successBlock?: SuccessCallback,
    failureBlock?: FailedCallback,
  ): void {
    if (!this.connectedDevice) {
      failureBlock?.(new Error('Device disconnected'));
      return;
    }
    const op: PendingOperation = {
      operationID,
      successBlock,
      failureBlock,
      commandBlock: async () => {
        const target = characteristicUuid.toUpperCase();
        let char = this.getCachedDisCharacteristic(target);
        if (!char) {
          const services = await this.connectedDevice!.services();
          for (const s of services) {
            const chars = await s.characteristics();
            for (const c of chars) {
              if (shortUuid(c.uuid) === target) {
                char = c;
                break;
              }
            }
            if (char) {
              break;
            }
          }
        }
        if (!char) {
          throw new Error('Characteristic not found');
        }
        const data = await char.read();
        if (!data?.value) {
          throw new Error('Empty characteristic value');
        }
        this.onOperationCharacteristicNotify(
          shortUuid(char.uuid),
          base64ToBytes(data.value),
        );
      },
    };
    this.enqueueOperation(op);
  }

  private enqueueOperation(op: PendingOperation): void {
    this.operationQueue.push(op);
    if (!this.currentOperation) {
      this.runNextOperation();
    }
  }

  private async runNextOperation(): Promise<void> {
    const op = this.operationQueue.shift();
    if (!op) {
      return;
    }
    this.currentOperation = op;
    this.opFinished = false;
    this.opWaitResolve = null;
    this.opWaitReject = null;
    this.receiveTimerCount = 0;
    // 对齐 MKSMOperation startCommunication：先开定时器再发命令，避免 Android notify 早于 timer 丢失
    this.startReceiveTimer();
    try {
      if (op.chunkedWrites?.length) {
        for (let i = 0; i < op.chunkedWrites.length; i++) {
          await this.writeCommandHex(op.chunkedWrites[i]);
          if (i < op.chunkedWrites.length - 1) {
            await new Promise<void>(r => setTimeout(r, 50));
          }
        }
      } else if (op.commandBlock) {
        await op.commandBlock();
      }
      if (!this.opFinished) {
        await new Promise<void>((resolve, reject) => {
          this.opWaitResolve = resolve;
          this.opWaitReject = reject;
        });
      }
    } catch (e) {
      if (!this.opFinished) {
        this.finishCurrentOperation(e as Error, null);
      }
    } finally {
      this.opWaitResolve = null;
      this.opWaitReject = null;
      this.runNextIfQueued();
    }
  }

  private startReceiveTimer(): void {
    this.stopReceiveTimer();
    this.operationTimer = setInterval(() => {
      this.receiveTimerCount += 1;
      if (this.receiveTimerCount >= 50) {
        this.completeOperation(new Error('Communication timeout'), null);
      }
    }, 100);
  }

  private stopReceiveTimer(): void {
    if (this.operationTimer) {
      clearInterval(this.operationTimer);
      this.operationTimer = null;
    }
  }

  private completeOperation(error: Error | null, returnData: unknown): void {
    this.finishCurrentOperation(error, returnData);
  }

  /** 结束当前 BLE 任务；下一任务仅在 runNextOperation 的 finally 中启动（对齐 iOS NSOperation 串行） */
  private finishCurrentOperation(error: Error | null, returnData: unknown): void {
    if (this.opFinished) {
      return;
    }
    this.opFinished = true;
    this.stopReceiveTimer();
    const op = this.currentOperation;
    this.currentOperation = null;
    if (!op) {
      this.opWaitReject?.(error ?? new Error('Request data error'));
      return;
    }
    if (error) {
      op.failureBlock?.(error);
      this.opWaitReject?.(error);
    } else if (returnData !== null && returnData !== undefined) {
      op.successBlock?.({msg: 'success', code: '1', result: returnData});
      this.opWaitResolve?.();
    } else {
      const reqErr = new Error('Request data error');
      op.failureBlock?.(reqErr);
      this.opWaitReject?.(reqErr);
    }
  }

  private runNextIfQueued(): void {
    if (this.operationQueue.length > 0 && !this.currentOperation) {
      this.runNextOperation();
    }
  }

  async disconnect(): Promise<void> {
    const wasConnected =
      this.connectStatus === CentralConnectStatus.Connected;
    if (this.connectedDevice) {
      try {
        await this.manager.cancelDeviceConnection(this.connectedDevice.id);
      } catch {
        /* ignore */
      }
    }
    this.clearConnectionResources();
    if (wasConnected) {
      this.notifyConnectStateChangedIfNeeded();
    } else {
      this.suppressConnectStateAlert = false;
    }
  }

  notifyLogData(enable: boolean): boolean {
    if (
      this.connectStatus !== CentralConnectStatus.Connected ||
      !this.connectedDevice ||
      !this.logChar ||
      !this.logChar.isNotifiable
    ) {
      return false;
    }
    if (enable) {
      if (this.logSubscription) {
        this.logNotifyEnabled = true;
        return true;
      }
      this.logNotifyEnabled = true;
      this.logSubscription = this.logChar.monitor((err, c) => {
        if (err || !c?.value || !this.logNotifyEnabled) {
          return;
        }
        try {
          const text = utf8Decode(base64ToBytes(c.value)).trim();
          if (text) {
            this.logDelegate?.mk_sm_receiveLog?.(text);
          }
        } catch {
          /* ignore */
        }
      });
      return true;
    }
    this.logNotifyEnabled = false;
    this.logSubscription?.remove();
    this.logSubscription = null;
    return true;
  }

  notifyStorageData(enable: boolean): boolean {
    if (
      this.connectStatus !== CentralConnectStatus.Connected ||
      !this.connectedDevice ||
      !this.storageChar ||
      !this.storageChar.isNotifiable
    ) {
      return false;
    }
    if (enable) {
      this.storageNotifyEnabled = true;
      if (this.storageSubscription) {
        return true;
      }
      this.storageSubscription = this.storageChar.monitor((err, c) => {
        if (err || !c?.value || !this.storageNotifyEnabled) {
          return;
        }
        const hex = hexStringFromData(base64ToBytes(c.value));
        if (hex) {
          this.storageDataDelegate?.mk_sm_receiveStorageData?.(hex);
        }
      });
      return true;
    }
    this.storageNotifyEnabled = false;
    this.storageSubscription?.remove();
    this.storageSubscription = null;
    return true;
  }
}

export default MKSMCentralManager;
