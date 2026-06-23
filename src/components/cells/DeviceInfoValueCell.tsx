import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

interface Props {
  label: string;
  value?: string;
}

/** 对齐 MKSMDeviceInfoCell：左右分栏、多行显示 */
const DeviceInfoValueCell: React.FC<Props> = ({label, value}) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value ?? ''}</Text>
  </View>
);

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    paddingVertical: 10,
    backgroundColor: '#fff',
  },
  label: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    paddingRight: 10,
  },
  value: {
    flex: 1,
    fontSize: 13,
    color: '#333',
    textAlign: 'right',
  },
});

export default DeviceInfoValueCell;
