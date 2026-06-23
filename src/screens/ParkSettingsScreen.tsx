import React, {useCallback, useRef, useState} from 'react';
import {Alert, StyleSheet, Text, TouchableOpacity, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import TabScreenLayout from '../components/TabScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import PickerButtonCell from '../components/cells/PickerButtonCell';
import TextFieldCell from '../components/cells/TextFieldCell';
import ButtonNoteCell from '../components/cells/ButtonNoteCell';
import NormalTextCell from '../components/cells/NormalTextCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import OptionPickerModal from '../components/OptionPickerModal';
import PasswordModal from '../components/PasswordModal';
import {useTabBackToScan} from '../hooks/useTabBackToScan';
import {
  ALGORITHM_OPTIONS,
  SENSITIVITY_OPTIONS,
  apiErrorMessage,
  configParkSettings,
  readParkSettings,
  runNoParkingCalibration,
  type ParkSettingsState,
  waitForBleReady,
} from '../utils/parkSettingsApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

type PickerState = {
  title: string;
  options: readonly string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
};

const ON_OFF = ['OFF', 'ON'] as const;

const DEFAULT_STATE: ParkSettingsState = {
  algorithms: 0,
  sensitivity: 0,
  cycle: '',
  duration: '',
  bleReportSwitch: 0,
  independentDataReport: 0,
};

const CALIBRATION_NOTE =
  '*Please ensure that there is no obstruction above the device and the parking space before "No Parking Calibration"..';

const BEACON_NOTE =
  '*Beacon data is a separate payload. When "Bluetooth Beacon Report Switch" is on, did normal parking data need to be reported separately?';

const ParkSettingsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const onBack = useTabBackToScan();
  const [loading, setLoading] = useState(true);
  const [state, setState] = useState<ParkSettingsState>(DEFAULT_STATE);
  const [picker, setPicker] = useState<PickerState | null>(null);
  // 三击计数
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 密码弹窗
  const [passwordModalVisible, setPasswordModalVisible] = useState(false);
  const [savedPassword, setSavedPassword] = useState('');

  const readData = useCallback(async () => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      setState(await readParkSettings());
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

  const saveData = async () => {
    setLoading(true);
    try {
      await configParkSettings(state);
      showToast('Success');
    } catch (e) {
      Alert.alert('Error', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const onCalibrate = async () => {
    setLoading(true);
    try {
      await runNoParkingCalibration();
      showToast('Success');
    } catch (e) {
      showToast(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const openPicker = (
    title: string,
    options: readonly string[],
    selectedIndex: number,
    onSelect: (index: number) => void,
  ) => {
    setPicker({title, options, selectedIndex, onSelect});
  };

  // 三击进入 Advanced Settings
  const handleTripleTap = () => {
    tapCountRef.current += 1;
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
    }
    tapTimerRef.current = setTimeout(() => {
      if (tapCountRef.current >= 3) {
        setPasswordModalVisible(true);
      }
      tapCountRef.current = 0;
    }, 400);
  };

  const handlePasswordCancel = () => {
    setPasswordModalVisible(false);
  };

  const handlePasswordConfirm = (password: string) => {
    setPasswordModalVisible(false);
    if (password === 'MOKO4567') {
      navigation.navigate('ParkAdvancedSettings');
    } else {
      showToast('Password Error');
    }
  };

  return (
    <TouchableOpacity activeOpacity={1} style={styles.flex} onPress={handleTripleTap}>
      <TabScreenLayout
        title="Parking"
        onBack={onBack}
        onSave={saveData}
        loading={loading}>
        <KeyboardFormScrollView style={styles.scroll}>
          <SectionSpacer />
          <View style={styles.group}>
            <PickerButtonCell
              label="Detection Algorithms"
              value={ALGORITHM_OPTIONS[state.algorithms] ?? ALGORITHM_OPTIONS[0]}
              onPress={() =>
                openPicker(
                  'Detection Algorithms',
                  ALGORITHM_OPTIONS,
                  state.algorithms,
                  algorithms => setState(s => ({...s, algorithms})),
                )
              }
            />
            <View style={styles.line} />
            <PickerButtonCell
              label="Detection Sensitivity"
              value={SENSITIVITY_OPTIONS[state.sensitivity] ?? SENSITIVITY_OPTIONS[0]}
              onPress={() =>
                openPicker(
                  'Detection Sensitivity',
                  SENSITIVITY_OPTIONS,
                  state.sensitivity,
                  sensitivity => setState(s => ({...s, sensitivity})),
                )
              }
            />
          </View>

          <SectionSpacer />
          <View style={styles.group}>
            <TextFieldCell
              label="Parking Detection Cycle"
              value={state.cycle}
              placeholder="1~60"
              unit=" s"
              maxLength={2}
              onChangeText={cycle => setState(s => ({...s, cycle}))}
            />
            <View style={styles.line} />
            <TextFieldCell
              label="Detection Confirmation Duration"
              value={state.duration}
              placeholder="1~60"
              unit=" s"
              maxLength={2}
              onChangeText={duration => setState(s => ({...s, duration}))}
            />
          </View>

          <SectionSpacer />
          <View style={styles.group}>
            <ButtonNoteCell
              label="No Parking Calibration"
              buttonTitle="Calibra"
              note={CALIBRATION_NOTE}
              onPress={onCalibrate}
            />
          </View>

          <SectionSpacer />
          <View style={styles.group}>
            <PickerButtonCell
              label="Bluetooth Beacon Report Switch"
              value={ON_OFF[state.bleReportSwitch] ?? ON_OFF[0]}
              onPress={() =>
                openPicker(
                  'Bluetooth Beacon Report Switch',
                  ON_OFF,
                  state.bleReportSwitch,
                  bleReportSwitch => setState(s => ({...s, bleReportSwitch})),
                )
              }
            />
            <View style={styles.line} />
            <PickerButtonCell
              label="Independent Parking Data Report"
              value={ON_OFF[state.independentDataReport] ?? ON_OFF[0]}
              onPress={() =>
                openPicker(
                  'Independent Parking Data Report',
                  ON_OFF,
                  state.independentDataReport,
                  independentDataReport =>
                    setState(s => ({...s, independentDataReport})),
                )
              }
            />
            <Text style={styles.note}>{BEACON_NOTE}</Text>
          </View>

          <SectionSpacer />
          <View style={styles.group}>
            <NormalTextCell
              label="Bluetooth Filter Settings"
              showArrow
              onPress={() => navigation.navigate('BleFix')}
            />
          </View>
        </KeyboardFormScrollView>

        <OptionPickerModal
          visible={picker != null}
          title={picker?.title ?? ''}
          options={picker ? [...picker.options] : []}
          selectedIndex={picker?.selectedIndex ?? 0}
          onSelect={index => {
            picker?.onSelect(index);
            setPicker(null);
          }}
          onDismiss={() => setPicker(null)}
        />

        <PasswordModal
          visible={passwordModalVisible}
          initialPassword={savedPassword}
          onCancel={handlePasswordCancel}
          onConfirm={handlePasswordConfirm}
        />
      </TabScreenLayout>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1},
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#eee',
    marginLeft: 15,
  },
  note: {
    fontSize: 12,
    color: '#999',
    paddingHorizontal: 15,
    paddingBottom: 12,
    backgroundColor: '#fff',
  },
});

export default ParkSettingsScreen;