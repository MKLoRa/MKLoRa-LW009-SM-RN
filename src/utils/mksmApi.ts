/** 兼容旧 PB 模板 import 路径，统一从 smApi / smMsbApi 导出 */
export * from './smApi';
export {
  waitForBleIdle,
  msbRead,
  msbConfig,
  readConnectionSettings,
  configConnectionSettings,
  readBleFixSettings,
  configBleFixSettings,
  readFilterByMacSettings,
  configFilterByMacSettings,
  readFilterByAdvNameSettings,
  configFilterByAdvNameSettings,
} from './smMsbApi';
export type {ConnectionSettingsState, BleFixState, FilterByListState} from './smMsbApi';
