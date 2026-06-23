import React, {useCallback, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import TabScreenLayout from '../components/TabScreenLayout';
import NormalTextCell from '../components/cells/NormalTextCell';
import TextSwitchCell from '../components/cells/TextSwitchCell';
import PickerButtonCell from '../components/cells/PickerButtonCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import OptionPickerModal from '../components/OptionPickerModal';
import {useTabBackToScan} from '../hooks/useTabBackToScan';
import {TIME_ZONE_LIST} from '../constants/timeZones';
import {showToast} from '../utils/toast';
import {apiErrorMessage} from '../utils/smApi';
import {
  configDeviceLowPowerPayload,
  configDeviceTimeZone,
  factoryResetDevice,
  readDeviceSettings,
  type DeviceSettingState,
} from '../utils/deviceSettingApi';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const DEFAULT_STATE: DeviceSettingState = {
  timeZone: 24,
  lowPowerPayload: false,
};

const DeviceSettingScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const onBack = useTabBackToScan();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<DeviceSettingState>(DEFAULT_STATE);
  const [timezonePicker, setTimezonePicker] = useState(false);

  const readData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await readDeviceSettings();
      setState(data);
    } catch (e) {
      showToast(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      readData();
    }, [readData]),
  );

  const onTimezoneSelect = async (index: number) => {
    setTimezonePicker(false);
    setState(prev => ({...prev, timeZone: index}));
    setLoading(true);
    try {
      await configDeviceTimeZone(index);
    } catch (e) {
      showToast(apiErrorMessage(e));
      readData();
    } finally {
      setLoading(false);
    }
  };

  const onLowPowerPayloadChange = async (value: boolean) => {
    setState(prev => ({...prev, lowPowerPayload: value}));
    setLoading(true);
    try {
      await configDeviceLowPowerPayload(value);
    } catch (e) {
      showToast(apiErrorMessage(e));
      setState(prev => ({...prev, lowPowerPayload: !value}));
    } finally {
      setLoading(false);
    }
  };

  const onFactoryReset = () => {
    Alert.alert(
      'Factory Reset',
      'After factory reset,all the data will be reseted to the factory values.',
      [
        {text: 'Cancel', style: 'cancel'},
        {
          text: 'OK',
          onPress: async () => {
            setLoading(true);
            try {
              await factoryResetDevice();
              showToast('Factory reset successfully!Please reconnect the device.');
            } catch (e) {
              showToast(apiErrorMessage(e));
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  return (
    <TabScreenLayout
      title="Device Settings"
      onBack={onBack}
      loading={loading}
      backgroundColor="#F2F2F2">
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <PickerButtonCell
            label="Current Time Zone"
            value={TIME_ZONE_LIST[state.timeZone] ?? TIME_ZONE_LIST[24]}
            onPress={() => setTimezonePicker(true)}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <TextSwitchCell
            label="Low Power Payload"
            value={state.lowPowerPayload}
            onValueChange={onLowPowerPayloadChange}
            disabled={loading}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="ON/OFF Settings"
            showArrow
            onPress={() => navigation.navigate('OnOffSettings')}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="Factory Reset"
            showArrow
            onPress={onFactoryReset}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="Device Information"
            showArrow
            onPress={() => navigation.navigate('DeviceInfo')}
          />
        </View>
      </KeyboardFormScrollView>

      <OptionPickerModal
        visible={timezonePicker}
        title="Current Time Zone"
        options={TIME_ZONE_LIST}
        selectedIndex={state.timeZone}
        onSelect={onTimezoneSelect}
        onDismiss={() => setTimezonePicker(false)}
      />
    </TabScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
});

export default DeviceSettingScreen;
