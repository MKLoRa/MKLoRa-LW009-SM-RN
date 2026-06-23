/**
 * MKSMSDKNormalDefines — enums and types (LW009-SM / MKLoRaWAN-SM)
 */

export enum CentralConnectStatus {
  Unknown = 0,
  Connecting,
  Connected,
  ConnectedFailed,
  Disconnect,
}

export enum CentralManagerStatus {
  Unable = 0,
  Enable,
}

export enum DeviceMode {
  Standby = 0,
  Timing,
  Periodic,
  Motion,
}

/** 对齐 mk_sm_positioningStrategy：仅 BLE / GPS / BLE+GPS */
export enum PositioningStrategy {
  BLE = 0,
  GPS,
  BLE_GPS,
}

/** 与 iOS mk_sm_loraWanRegion 一致（0–9，对应设备频段字节） */
export enum LoRaWanRegion {
  AS923 = 0,
  AU915,
  CN470,
  CN779,
  EU433,
  EU868,
  KR920,
  IN865,
  US915,
  RU864,
  AS923_1,
  AS923_2,
  AS923_3,
  AS923_4
}

export enum TxPower {
  Neg40dBm = 0,
  Neg20dBm,
  Neg16dBm,
  Neg12dBm,
  Neg8dBm,
  Neg4dBm,
  dBm0,
  dBm2,
  dBm3,
  dBm4,
  dBm5,
  dBm6,
  dBm7,
  dBm8,
}

export enum BluetoothFixMechanism {
  TimePriority = 0,
  RssiPriority,
}

/** 对齐 mk_sm_PHYMode */
export enum PHYMode {
  BLE4 = 0,
  BLE5,
  BLE4AndBLE5,
  CodedBLE5,
}

export enum LoRaWanModem {
  ABP = 0,
  OTAA = 1,
}

export enum FilterByOther {
  A = 0,
  AB,
  AOrB,
  ABC,
  ABOrC,
  AOrBOrC,
}

/** LW009-SM protocol constants（对齐 MKSMSDKNormalDefines.h） */
export const PROTOCOL = {
  HEAD_SINGLE: 0xed,
  HEAD_PACKET: 0xee,
  FLAG_READ: 0x00,
  FLAG_WRITE: 0x01,
  FLAG_NOTIFY: 0x02,
  MAX_DATA_LEN_IOS: 178,
  MAX_DATA_LEN: 240,
  SERVICE_CUSTOM: 'AA00',
  CHAR_PASSWORD: 'AA00',
  CHAR_DISCONNECT: 'AA01',
  /** 用户协议 R/W/notify（对齐 CBPeripheral+MKSMAdd sm_custom → AA02） */
  CHAR_CUSTOM: 'AA02',
  CHAR_DEFAULT: 'AA03',
  /** 日志 notify only（对齐 CBPeripheral+MKSMAdd sm_log → AA04） */
  CHAR_LOG: 'AA04',
  CHAR_PRODUCTION: 'AA06',
  DIS_SERVICE: '180A',
  /** 扫描 Service Data UUID（对齐 MKSMCentralManager.m AA13） */
  SCAN_SERVICE_UUIDS: ['AA13'] as const,
  /** AA13 Service Data payload 23 字节 */
  ADV_PAYLOAD_LEN: 23,
  /** payload hex 长度 */
  ADV_CONTENT_HEX_LEN: 46,
  DEFAULT_PASSWORD: 'Moko4321',
  SUPER_PASSWORD: 'MOKOMOKO',
} as const;

/** 对齐 MKSMCentralManager.m parseModelWithRssi → MKSMScanPageModel */
export interface ScannedDeviceModel {
  id: string;
  rssi: number;
  deviceName: string;
  connectable: boolean;
  txPower: number;
  deviceType: string;
  macAddress: string;
  voltage: string;
  lowPower: boolean;
  needPassword: boolean;
  parked: boolean;
  parkDetectionMode: string;
  selfTestStatus: string;
  parkCalibrationStatus: boolean;
  echoData: string;
  m_xData: number;
  m_yData: number;
  m_zData: number;
  timestamp: string;
  supportT: boolean;
  temperature: string;
}
