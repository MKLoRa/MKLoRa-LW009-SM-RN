/**
 * MKSMConnectModel — 连接 + 时间同步（对齐 MKSMConnectModel.m）
 */

import {Platform} from 'react-native';
import MKSMCentralManager from './MKSMCentralManager';
import MKSMInterfaceConfig from './MKSMInterfaceConfig';
import {ScannedDeviceModel} from './MKSMSDKDefines';
import {clearDebuggerLogs} from '../utils/debuggerLogStorage';
import {
  clearConnectedMacAddress,
  getConnectedMacAddress,
  setConnectedMacAddress,
} from '../utils/smSession';
import {
  clearSyncDataList,
  clearSyncSessionPrefs,
} from '../utils/syncDataStorage';
import {waitForBleReady} from '../utils/mksmApi';

export interface ConnectOptions {
  deviceId: string;
  password?: string;
  deviceType?: string;
}

class MKSMConnectModel {
  private static instance: MKSMConnectModel | null = null;
  hasPassword = false;
  deviceType = '00';
  private debuggerMode = false;
  private dfuInProgress = false;

  static shared(): MKSMConnectModel {
    if (!MKSMConnectModel.instance) {
      MKSMConnectModel.instance = new MKSMConnectModel();
    }
    return MKSMConnectModel.instance;
  }

  async connectDevice(
    device: ScannedDeviceModel,
    password: string,
  ): Promise<void> {
    const needPwd = device.needPassword || !device.macAddress;
    const pwd = password.trim();
    if (needPwd && pwd.length !== 8) {
      throw new Error('The password should be 8 characters.');
    }
    const connectPwd = pwd.length === 8 ? pwd : undefined;

    const central = MKSMCentralManager.shared();
    await central.connectPeripheral(device.id, connectPwd);
    this.hasPassword = !!connectPwd;
    this.deviceType = '00';

    setConnectedMacAddress(device.macAddress ?? '');

    const synced = await this.configDate();
    if (!synced) {
      clearConnectedMacAddress();
      await central.disconnect();
      throw new Error('Config Date Error');
    }

    await clearSyncSessionPrefs();
    await clearSyncDataList();
  }

  async clearLocalDebuggerLogs(): Promise<void> {
    const mac = getConnectedMacAddress();
    if (!mac) {
      return;
    }
    await clearDebuggerLogs(mac);
  }

  setDebuggerMode(enabled: boolean): void {
    this.debuggerMode = enabled;
  }

  isDebuggerMode(): boolean {
    return this.debuggerMode;
  }

  setDfuInProgress(inProgress: boolean): void {
    this.dfuInProgress = inProgress;
  }

  isDfuInProgress(): boolean {
    return this.dfuInProgress;
  }

  async disconnectFromDevice(): Promise<void> {
    await this.clearLocalDebuggerLogs();
    MKSMCentralManager.shared().suppressNextConnectStateAlert();
    await MKSMCentralManager.shared().disconnect();
    this.hasPassword = false;
    this.deviceType = '00';
    clearConnectedMacAddress();
  }

  private async configDate(): Promise<boolean> {
    if (!(await waitForBleReady())) {
      return false;
    }
    const timestamp = Math.floor(Date.now() / 1000);
    for (let attempt = 0; attempt < 3; attempt++) {
      if (attempt > 0) {
        await new Promise<void>(r =>
          setTimeout(r, Platform.OS === 'android' ? 400 : 200),
        );
      }
      const ok = await new Promise<boolean>(resolve => {
        MKSMInterfaceConfig.configDeviceTime(
          timestamp,
          () => resolve(true),
          () => resolve(false),
        );
      });
      if (ok) {
        return true;
      }
    }
    return false;
  }
}

export default MKSMConnectModel;
