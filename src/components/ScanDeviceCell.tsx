import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {ScanListItem} from '../types/scan';
import {NAVBAR_COLOR} from '../theme/colors';

/** 对齐 MKSMScanController heightForRowAtIndexPath = 90 */
export const SCAN_CELL_HEIGHT = 90;

const OFFSET_X = 15;
const RSSI_LEFT = 20;
const RSSI_TOP = 10;
const RSSI_ICON_W = 20;
const RSSI_ICON_H = 14;
const RSSI_LABEL_W = 40;
const CONNECT_W = 80;
const CONNECT_H = 30;
const TITLE_LEFT = RSSI_LEFT + RSSI_ICON_W + 15;
const BATTERY_LEFT = 20;
const BATTERY_ICON_W = 22;
const BATTERY_ICON_H = 12;
const TX_LEFT = BATTERY_LEFT + BATTERY_ICON_W + 5;
const TX_W = 120;
const NAME_LINE_H = 18;
const MAC_LINE_H = 14;
const METRICS_LINE_H = 12;
const TIME_LINE_H = 10;
const LIST_MARGIN_H = 10;

const RSSI_CENTER_Y = RSSI_TOP + RSSI_ICON_H / 2;
const DEVICE_NAME_TOP = RSSI_CENTER_Y - NAME_LINE_H / 2;
const MAC_TOP = DEVICE_NAME_TOP + NAME_LINE_H + 3;
const BATTERY_TOP = MAC_TOP + MAC_LINE_H + 15;
const METRICS_CENTER_Y = BATTERY_TOP + BATTERY_ICON_H + 2;
const METRICS_TEXT_TOP = METRICS_CENTER_Y - METRICS_LINE_H / 2;
const BATTERY_TEXT_TOP = METRICS_CENTER_Y;
const RSSI_LABEL_TOP = RSSI_TOP + RSSI_ICON_H + 5;
const RSSI_LABEL_LEFT = RSSI_LEFT + RSSI_ICON_W / 2 - RSSI_LABEL_W / 2;
const BATTERY_TEXT_LEFT = BATTERY_LEFT + BATTERY_ICON_W / 2 - 25;
const TIME_TOP = METRICS_CENTER_Y - TIME_LINE_H / 2;

interface Props {
  item: ScanListItem;
  onConnect: () => void;
}

const ScanDeviceCell: React.FC<Props> = ({item, onConnect}) => {
  const {width: windowWidth} = useWindowDimensions();
  const cellWidth = windowWidth - LIST_MARGIN_H * 2;
  const connectLeft = cellWidth - OFFSET_X - CONNECT_W;
  const timeLeft = connectLeft;

  const displayName = item.deviceName?.trim() ? item.deviceName : 'N/A';
  const mac = item.macAddress?.trim() ? item.macAddress : 'N/A';
  const batteryLabel = item.lowPower ? 'Low' : 'Full';
  const batteryIcon = item.lowPower
    ? require('../../assets/images/sm_scan_lowBatteryIcon.png')
    : require('../../assets/images/sm_scan_highBatteryIcon.png');
  const showConnect = item.connectable !== false;
  const titleRight = OFFSET_X + CONNECT_W + 8;

  return (
    <View style={styles.cell}>
      {showConnect ? (
        <Pressable style={styles.connectBtn} onPress={onConnect}>
          <Text style={styles.connectText}>CONNECT</Text>
        </Pressable>
      ) : null}

      <Image
        source={require('../../assets/images/sm_scan_rssiIcon.png')}
        style={styles.rssiIcon}
      />
      <Text style={styles.rssiText}>{item.rssi}dBm</Text>

      <Text
        style={[styles.deviceName, {right: titleRight}]}
        numberOfLines={1}>
        {displayName}
      </Text>
      <Text
        style={[
          styles.macLabel,
          {right: showConnect ? OFFSET_X + CONNECT_W + 5 : OFFSET_X},
        ]}
        numberOfLines={1}>
        {`MAC: ${mac}`}
      </Text>

      <Image source={batteryIcon} style={styles.batteryIcon} />
      <Text style={styles.batteryText}>{batteryLabel}</Text>

      <Text style={styles.txPower} numberOfLines={1}>
        {`Tx Power:  ${item.txPower}dBm`}
      </Text>
      <Text
        style={[
          styles.timeText,
          showConnect
            ? {left: timeLeft, right: OFFSET_X}
            : {left: TITLE_LEFT, right: OFFSET_X},
        ]}
        numberOfLines={1}>
        {item.scanTime}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  cell: {
    height: SCAN_CELL_HEIGHT,
    backgroundColor: '#fff',
    position: 'relative',
    overflow: 'hidden',
  },
  connectBtn: {
    position: 'absolute',
    right: OFFSET_X,
    top: 5,
    width: CONNECT_W,
    height: CONNECT_H,
    borderRadius: 10,
    backgroundColor: NAVBAR_COLOR,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 0,
    paddingVertical: 0,
    zIndex: 2,
  },
  connectText: {
    width: CONNECT_W,
    height: CONNECT_H,
    lineHeight: CONNECT_H,
    color: '#fff',
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    ...(Platform.OS === 'android'
      ? {includeFontPadding: false, textAlignVertical: 'center' as const}
      : {}),
  },
  rssiIcon: {
    position: 'absolute',
    left: RSSI_LEFT,
    top: RSSI_TOP,
    width: RSSI_ICON_W,
    height: RSSI_ICON_H,
  },
  rssiText: {
    position: 'absolute',
    left: RSSI_LABEL_LEFT,
    top: RSSI_LABEL_TOP,
    width: RSSI_LABEL_W,
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
  },
  deviceName: {
    position: 'absolute',
    left: TITLE_LEFT,
    top: DEVICE_NAME_TOP,
    fontSize: 15,
    color: '#333',
    lineHeight: NAME_LINE_H,
  },
  macLabel: {
    position: 'absolute',
    left: TITLE_LEFT,
    top: MAC_TOP,
    fontSize: 12,
    color: '#666',
    lineHeight: MAC_LINE_H,
  },
  batteryIcon: {
    position: 'absolute',
    left: BATTERY_LEFT,
    top: BATTERY_TOP,
    width: BATTERY_ICON_W,
    height: BATTERY_ICON_H,
  },
  batteryText: {
    position: 'absolute',
    left: BATTERY_TEXT_LEFT,
    top: BATTERY_TEXT_TOP,
    width: 50,
    fontSize: 10,
    color: '#666',
    textAlign: 'center',
    lineHeight: TIME_LINE_H,
  },
  txPower: {
    position: 'absolute',
    left: TX_LEFT,
    top: METRICS_TEXT_TOP,
    width: TX_W,
    fontSize: 12,
    color: '#333',
    lineHeight: METRICS_LINE_H,
  },
  timeText: {
    position: 'absolute',
    top: TIME_TOP,
    fontSize: 10,
    color: '#333',
    lineHeight: TIME_LINE_H,
    textAlign: 'left',
  },
});

export default ScanDeviceCell;
