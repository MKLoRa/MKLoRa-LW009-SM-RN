import {ScannedDeviceModel} from '../sdk/MKSMSDKDefines';

export interface ScanListItem extends ScannedDeviceModel {
  scanTime: string;
  lastScanDate: number;
}
