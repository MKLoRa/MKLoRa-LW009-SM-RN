import {
  CommonActions,
  createNavigationContainerRef,
} from '@react-navigation/native';
import MKSMCentralManager from '../sdk/MKSMCentralManager';
import MKSMConnectModel from '../sdk/MKSMConnectModel';
import {store} from '../store';
import {setConnectedDevice} from '../store/deviceSlice';
import type {RootStackParamList} from '../types/navigation';

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

/** 断开 BLE、清理会话并 reset 到扫描页（任意栈深度均可） */
export async function resetToScan(): Promise<void> {
  const central = MKSMCentralManager.shared();
  central.stopScan();
  central.suppressNextConnectStateAlert();
  MKSMConnectModel.shared().setDebuggerMode(false);
  await MKSMConnectModel.shared().disconnectFromDevice();
  store.dispatch(setConnectedDevice(null));
  central.clearDisconnectTypeNotified();
  if (navigationRef.isReady()) {
    navigationRef.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [{name: 'Scan'}],
      }),
    );
  }
}
