/** Auto-generated from MKSMInterface.m */
import MKSMCentralManager from "./MKSMCentralManager";
import {TaskOperationID} from "./TaskOperationID";
import {buildPacketReadCommand, buildReadCommand} from "./protocol/CommandBuilder";
import {parseFilterAdvNameList} from "./MKSMSDKDataAdopter";

type SucBlock = (data: {msg: string; code: string; result: unknown}) => void;
type FailedBlock = (error: Error) => void;

const central = () => MKSMCentralManager.shared();

function readData(
  taskID: TaskOperationID,
  cmdFlag: string,
  suc?: SucBlock,
  failed?: FailedBlock,
) {
  central().addTaskWithTaskID(taskID, buildReadCommand(cmdFlag), suc, failed);
}

function readGatt(
  taskID: TaskOperationID,
  uuid: string,
  suc?: SucBlock,
  failed?: FailedBlock,
) {
  central().addReadTaskWithTaskID(taskID, uuid, suc, failed);
}

export const MKSMInterface = {

  // ==================== GATT Read (Device Service Information) ====================
  read_device_model(suc?: SucBlock, failed?: FailedBlock) {
    readGatt(TaskOperationID.mk_sm_taskReadDeviceModelOperation, "2A24", suc, failed);
  },
  read_firmware(suc?: SucBlock, failed?: FailedBlock) {
    readGatt(TaskOperationID.mk_sm_taskReadFirmwareOperation, "2A26", suc, failed);
  },
  read_hardware(suc?: SucBlock, failed?: FailedBlock) {
    readGatt(TaskOperationID.mk_sm_taskReadHardwareOperation, "2A27", suc, failed);
  },
  read_software(suc?: SucBlock, failed?: FailedBlock) {
    readGatt(TaskOperationID.mk_sm_taskReadSoftwareOperation, "2A28", suc, failed);
  },
  read_manufacturer(suc?: SucBlock, failed?: FailedBlock) {
    readGatt(TaskOperationID.mk_sm_taskReadManufacturerOperation, "2A29", suc, failed);
  },

  // ==================== System ====================
  read_time_zone(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadTimeZoneOperation, "14", suc, failed);
  },
  read_mac_address(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadMacAddressOperation, "15", suc, failed);
  },
  read_selftest_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadSelftestStatusOperation, "16", suc, failed);
  },
  read_pcba_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadPCBAStatusOperation, "17", suc, failed);
  },
  read_battery_voltage(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBatteryVoltageOperation, "19", suc, failed);
  },
  read_shutdown_payload_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadShutdownPayloadStatusOperation, "1b", suc, failed);
  },
  read_low_power_payload_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLowPowerPayloadStatusOperation, "1c", suc, failed);
  },
  read_heartbeat_interval(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadHeartbeatIntervalOperation, "1d", suc, failed);
  },
  read_parking_detection_package(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionPackageOperation, "1e", suc, failed);
  },
  read_ble_positioning_timeout(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBlePositioningTimeoutOperation, "1f", suc, failed);
  },
  read_ble_positioning_number_of_mac(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBlePositioningNumberOfMacOperation, "20", suc, failed);
  },
  read_calibration_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadCalibrationStatusOperation, "21", suc, failed);
  },
  read_slave_system_info(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadSlaveSystemInfoOperation, "22", suc, failed);
  },

  // ==================== Bluetooth ====================
  read_connectation_need_password(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadConnectationNeedPasswordOperation, "30", suc, failed);
  },
  read_password(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadPasswordOperation, "31", suc, failed);
  },
  read_broadcast_timeout(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBroadcastTimeoutOperation, "32", suc, failed);
  },
  read_tx_power(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadTxPowerOperation, "33", suc, failed);
  },
  read_device_name(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadDeviceNameOperation, "34", suc, failed);
  },
  read_adv_interval(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadAdvIntervalOperation, "35", suc, failed);
  },
  // 对齐 iOS: sm_readBeaconModeStatusWithSucBlock -> cmd flag "20"
  read_beacon_mode_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBeaconModeStatusOperation, "20", suc, failed);
  },
  // 对齐 iOS: sm_readDeviceConnectableWithSucBlock -> cmd flag "22"
  read_device_connectable(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadDeviceConnectableOperation, "22", suc, failed);
  },
  // ==================== Parking Detection ====================
  read_parking_part_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingPartStatusOperation, "3e", suc, failed);
  },
  read_parking_detection_sensitivity(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionSensitivityOperation, "3f", suc, failed);
  },
  read_parking_detection_alogorithms(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionAlogorithmsOperation, "40", suc, failed);
  },
  read_parking_detection_cycle(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionCycleOperation, "41", suc, failed);
  },
  read_parking_detection_confirmation_duration(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionConfirmationDurationOperation, "42", suc, failed);
  },
  read_parking_detection_threshold(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingDetectionThresholdOperation, "43", suc, failed);
  },
  read_parking_slot_type(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingSlotTypeOperation, "44", suc, failed);
  },
  read_self_calibration_switch(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadSelfCalibrationSwitchOperation, "45", suc, failed);
  },
  read_self_calibration_trigger_value(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadSelfCalibrationTriggerValueOperation, "46", suc, failed);
  },
  read_self_calibration_delay_time(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadSelfCalibrationDelayTimeOperation, "47", suc, failed);
  },
  read_parking_system_logs(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingSystemLogsOperation, "49", suc, failed);
  },

  // ==================== RSSI & Filter ====================
  read_rssi_filter_value(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadRssiFilterValueOperation, "51", suc, failed);
  },
  read_filter_relationship(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterRelationshipOperation, "52", suc, failed);
  },
  read_filter_by_mac_precise_match(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByMacPreciseMatchOperation, "53", suc, failed);
  },
  read_filter_by_mac_reverse_filter(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByMacReverseFilterOperation, "54", suc, failed);
  },
  read_filter_mac_address_list(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterMACAddressListOperation, "55", suc, failed);
  },
  read_filter_by_adv_name_precise_match(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByAdvNamePreciseMatchOperation, "56", suc, failed);
  },
  read_filter_by_adv_name_reverse_filter(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByAdvNameReverseFilterOperation, "57", suc, failed);
  },
  read_filter_adv_name_list(suc?: SucBlock, failed?: FailedBlock) {
    // 对齐 iOS: ee005800 (分包协议，帧头 ee)
    central().addTaskWithTaskID(
      TaskOperationID.mk_sm_taskReadFilterAdvNameListOperation,
      "ee005800",
      (data) => {
        const result = data.result;
        let nameList: string[] = [];
        if (Array.isArray(result)) {
          nameList = parseFilterAdvNameList(result as Uint8Array[]);
        } else if (result && typeof result === 'object' && 'nameList' in result) {
          nameList = (result as {nameList: string[]}).nameList;
        }
        const resultDic = {
          msg: 'success',
          code: '1',
          result: { nameList }
        };
        if (suc) {
          suc(resultDic);
        }
      },
      failed,
    );
  },
  read_filter_type_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterTypeStatusOperation, "59", suc, failed);
  },

  // ==================== iBeacon ====================
  read_filter_by_beacon_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBeaconStatusOperation, "5a", suc, failed);
  },
  read_filter_by_beacon_major_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBeaconMajorRangeOperation, "5b", suc, failed);
  },
  read_filter_by_beacon_minor_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBeaconMinorRangeOperation, "5c", suc, failed);
  },
  read_filter_by_beacon_uuid(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBeaconUUIDOperation, "5d", suc, failed);
  },

  // ==================== Eddystone ====================
  read_filter_by_uid_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByUIDStatusOperation, "5e", suc, failed);
  },
  read_filter_by_uid_namespace_id(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByUIDNamespaceIDOperation, "5f", suc, failed);
  },
  read_filter_by_uid_instance_id(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByUIDInstanceIDOperation, "60", suc, failed);
  },
  read_filter_by_url_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByURLStatusOperation, "61", suc, failed);
  },
  read_filter_by_url_content(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByURLContentOperation, "62", suc, failed);
  },
  read_filter_by_tlm_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByTLMStatusOperation, "63", suc, failed);
  },
  read_filter_by_tlm_version(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByTLMVersionOperation, "64", suc, failed);
  },

  // ==================== BXP Devices ====================
  read_filter_by_bxp_beacon_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBXPBeaconStatusOperation, "65", suc, failed);
  },
  read_filter_by_bxp_beacon_major_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBXPBeaconMajorRangeOperation, "66", suc, failed);
  },
  read_filter_by_bxp_beacon_minor_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBXPBeaconMinorRangeOperation, "67", suc, failed);
  },
  read_filter_by_bxp_beacon_uuid(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBXPBeaconUUIDOperation, "68", suc, failed);
  },
  read_bxp_button_filter_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBXPButtonFilterStatusOperation, "6c", suc, failed);
  },
  read_bxp_button_alarm_filter_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBXPButtonAlarmFilterStatusOperation, "6d", suc, failed);
  },
  read_filter_by_bxp_tag_id_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByBXPTagIDStatusOperation, "6e", suc, failed);
  },
  read_precise_match_tag_id_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadPreciseMatchTagIDStatusOperation, "6f", suc, failed);
  },
  read_reverse_filter_tag_id_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadReverseFilterTagIDStatusOperation, "70", suc, failed);
  },
  read_filter_bxp_tag_id_list(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterBXPTagIDListOperation, "71", suc, failed);
  },

  // ==================== PIR ====================
  read_filter_by_pir_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirStatusOperation, "72", suc, failed);
  },
  read_filter_by_pir_detection_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirDetectionStatusOperation, "73", suc, failed);
  },
  read_filter_by_pir_sensor_sensitivity(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirSensorSensitivityOperation, "74", suc, failed);
  },
  read_filter_by_pir_door_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirDoorStatusOperation, "75", suc, failed);
  },
  read_filter_by_pir_delay_response_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirDelayResponseStatusOperation, "76", suc, failed);
  },
  read_filter_by_pir_major_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirMajorRangeOperation, "77", suc, failed);
  },
  read_filter_by_pir_minor_range(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByPirMinorRangeOperation, "78", suc, failed);
  },

  // ==================== Other ====================
  read_filter_by_other_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByOtherStatusOperation, "79", suc, failed);
  },
  read_filter_by_other_relationship(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByOtherRelationshipOperation, "7a", suc, failed);
  },
  read_filter_by_other_conditions(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadFilterByOtherConditionsOperation, "7b", suc, failed);
  },

  // ==================== LoRaWAN ====================
  read_lorawan_network_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanNetworkStatusOperation, "90", suc, failed);
  },
  read_lorawan_region(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanRegionOperation, "91", suc, failed);
  },
  read_lorawan_modem(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanModemOperation, "92", suc, failed);
  },
  read_lorawan_deveui(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanDEVEUIOperation, "93", suc, failed);
  },
  read_lorawan_appeui(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanAPPEUIOperation, "94", suc, failed);
  },
  read_lorawan_appkey(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanAPPKEYOperation, "95", suc, failed);
  },
  read_lorawan_devaddr(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanDEVADDROperation, "96", suc, failed);
  },
  read_lorawan_appskey(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanAPPSKEYOperation, "97", suc, failed);
  },
  read_lorawan_nwkskey(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanNWKSKEYOperation, "98", suc, failed);
  },
  read_lorawan_ch(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanCHOperation, "99", suc, failed);
  },
  read_lorawan_dr(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanDROperation, "9a", suc, failed);
  },
  read_lorawan_uplink_strategy(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanUplinkStrategyOperation, "9b", suc, failed);
  },
  read_lorawan_duty_cycle_status(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanDutyCycleStatusOperation, "9c", suc, failed);
  },
  read_lorawan_adrack_limit(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanADRACKLimitOperation, "9d", suc, failed);
  },
  read_lorawan_adrack_delay(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanADRACKDelayOperation, "9e", suc, failed);
  },
  read_lorawan_time_sync_interval(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanDevTimeSyncIntervalOperation, "9f", suc, failed);
  },
  read_lorawan_network_check_interval(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLorawanNetworkCheckIntervalOperation, "a0", suc, failed);
  },

  // ==================== Payload ====================
  read_heartbeat_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadHeartbeatPayloadDataOperation, "a1", suc, failed);
  },
  read_parking_info_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadParkingInfoPayloadDataOperation, "a2", suc, failed);
  },
  read_beacon_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadBeaconPayloadDataOperation, "a3", suc, failed);
  },
  read_low_power_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadLowPowerPayloadDataOperation, "a4", suc, failed);
  },
  read_shut_down_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadShutDownPayloadDataOperation, "a5", suc, failed);
  },
  read_event_payload_data(suc?: SucBlock, failed?: FailedBlock) {
    readData(TaskOperationID.mk_sm_taskReadEventPayloadDataOperation, "a6", suc, failed);
  },

};

export default MKSMInterface;