import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

export type BatteryCycleInfo = {
  workTimes: string;
  advCount: string;
  flashOperationCount: string;
  axisWakeupTimes: string;
  blePostionTimes: string;
  wifiPostionTimes: string;
  gpsPostionTimes: string;
  loraSendCount: string;
  loraPowerConsumption: string;
};

interface Props {
  info: BatteryCycleInfo;
  title?: string;
}

const BatteryCycleInfoPanel: React.FC<Props> = ({
  info,
  title = 'Battery Information:',
}) => (
  <View style={styles.panel}>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.line}>Work Time: {info.workTimes} s</Text>
    <Text style={styles.line}>ADV Count: {info.advCount} times</Text>
    <Text style={styles.line}>
      Flash Operation Count: {info.flashOperationCount} times
    </Text>
    <Text style={styles.line}>
      Axis Wakeup Times: {info.axisWakeupTimes}s
    </Text>
    <Text style={styles.line}>BLE Position Times: {info.blePostionTimes}s</Text>
    <Text style={styles.line}>WIFI Position Times: {info.wifiPostionTimes}s</Text>
    <Text style={styles.line}>GPS Position Times: {info.gpsPostionTimes}s</Text>
    <Text style={styles.line}>
      LoRa Send Count: {info.loraSendCount} times
    </Text>
    <Text style={styles.line}>
      LoRa Power Consumption: {info.loraPowerConsumption} mAS
    </Text>
  </View>
);

const styles = StyleSheet.create({
  panel: {
    backgroundColor: '#fff',
    paddingHorizontal: 15,
    paddingVertical: 12,
    minHeight: 240,
  },
  title: {fontSize: 15, color: '#333', marginBottom: 10},
  line: {fontSize: 13, color: '#333', marginTop: 10},
});

export default BatteryCycleInfoPanel;
