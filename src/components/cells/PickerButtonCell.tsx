import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';

interface Props {
  label: string;
  value: string;
  onPress: () => void;
}

const PickerButtonCell: React.FC<Props> = ({label, value, onPress}) => (
  <Pressable style={styles.row} onPress={onPress}>
    <Text style={styles.label} numberOfLines={2}>
      {label}
    </Text>
    <View style={styles.btn}>
      <Text
        style={styles.btnText}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}>
        {value}
      </Text>
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 15,
    backgroundColor: '#fff',
  },
  label: {
    fontSize: 15,
    color: '#333',
    flex: 1,
    flexShrink: 1,
    marginRight: 10,
  },
  /** 对齐 MKTextButtonCell selectButtonWidth = 130 */
  btn: {
    width: 130,
    minHeight: 30,
    flexShrink: 0,
    backgroundColor: '#f0f0f0',
    borderRadius: 4,
    paddingHorizontal: 8,
    justifyContent: 'center',
  },
  btnText: {fontSize: 14, color: '#333', textAlign: 'center'},
});

export default PickerButtonCell;
