export type RootStackParamList = {
  Scan: undefined;
  About: undefined;
  MainTabs: undefined;
  LoRaSettings: undefined;
  LoRaApp: undefined;
  BleSettings: undefined;
  BleFix: undefined;
  OnOffSettings: undefined;
  FilterByMac: undefined;
  FilterByAdvName: undefined;
  FilterByBeacon: {variant: 'beacon' | 'bxp'};
  FilterByUID: undefined;
  FilterByURL: undefined;
  FilterByTLM: undefined;
  FilterByOther: undefined;
  FilterByRawData: undefined;
  DeviceInfo: undefined;
  Update: undefined;
  Selftest: undefined;
  SlaveUpdate: undefined;
  Debugger: {macAddress?: string} | undefined;
  MessageType:undefined;
  FilterByBXPButton:undefined;
  FilterByBXPTag:undefined;
  FilterByPir:undefined;
  ParkAdvancedSettings:undefined;
};

export type MainTabParamList = {
  LORA: undefined;
  PARKING: undefined;
  GENERAL: undefined;
  DEVICE: undefined;
};
