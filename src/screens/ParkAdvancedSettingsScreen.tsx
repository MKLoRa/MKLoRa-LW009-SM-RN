import React, {useCallback, useRef, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import StackScreenLayout from '../components/StackScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import TextSwitchCell from '../components/cells/TextSwitchCell';
import TextFieldCell from '../components/cells/TextFieldCell';
import NormalTextCell from '../components/cells/NormalTextCell';
import PickerButtonCell from '../components/cells/PickerButtonCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import OptionPickerModal from '../components/OptionPickerModal';
import { apiErrorMessage,waitForBleReady } from '../utils/smApi';
import {
  readParkAdvancedSettings,
  configParkAdvancedSettings,
  type ParkAdvancedSettingsState,
} from '../utils/smParkAdvancedApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const SLOT_TYPE_OPTIONS = ['0', '1'];

type PickerState = {
  title: string;
  options: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
};

const ParkAdvancedSettingsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<ParkAdvancedSettingsState>({
    isOn: false,
    triggerValue: '',
    delayTime: '',
    partStatus: 'Sleep',
    slotType: 0,
    xThreshold: '',
    yThreshold: '',
    zThreshold: '',
  });
  const [picker, setPicker] = useState<PickerState | null>(null);
  const stateRef = useRef<ParkAdvancedSettingsState>(state);

  const readData = useCallback(async (cancelled: () => boolean) => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        if (!cancelled()) {
          showToast('The current connection device is in disconnect');
        }
        return;
      }
      const data = await readParkAdvancedSettings();
      if (!cancelled()) {
        setState(data);
        stateRef.current = data;
      }
    } catch (e) {
      if (!cancelled()) {
        showToast(apiErrorMessage(e));
      }
    } finally {
      if (!cancelled()) {
        setLoading(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      readData(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [readData]),
  );

  const saveData = async () => {
    stateRef.current = state;
    setSaving(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      await configParkAdvancedSettings(stateRef.current);
      showToast('Success');
      setPicker(null);
    } catch (e) {
      const msg = apiErrorMessage(e);
      if (msg.includes('Save failed') || msg.includes('Opps')) {
        Alert.alert('Error', 'Opps！Save failed. Please check the input characters and try again.');
      } else {
        showToast(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const openPicker = (
    title: string,
    options: string[],
    selectedIndex: number,
    onSelect: (index: number) => void,
  ) => {
    setPicker({title, options, selectedIndex, onSelect});
  };

  const busy = loading || saving;

  return (
    <StackScreenLayout
      title="Advanced Settings"
      onBack={() => navigation.goBack()}
      onSave={saveData}
      loading={busy}
      loadingText={saving ? 'Config...' : 'Reading...'}>
      <KeyboardFormScrollView style={styles.scroll}>
        {/* Section 0: Self Calibration Switch */}
        <SectionSpacer />
        <View style={styles.group}>
          <TextSwitchCell
            label="Self Calibration Switch"
            value={state.isOn}
            onValueChange={v => setState(s => ({...s, isOn: v}))}
          />
        </View>

        {/* Section 1: Self Calibration Trigger Value & Delay Time */}
        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="Self Calibration Trigger Value"
            value={state.triggerValue}
            placeholder="600~6000"
            maxLength={4}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, triggerValue: t}))}
          />
          <View style={styles.line} />
          <TextFieldCell
            label="Self Calibration Delay Time"
            value={state.delayTime}
            placeholder="30~240"
            unit="s"
            maxLength={3}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, delayTime: t}))}
          />
        </View>

        {/* Section 2: Parking Detection Times & Parking Part Status */}
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="Parking Detection Times"
            value={state.detectionTime || '—'}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Parking Part Status"
            value={state.partStatus || '—'}
          />
        </View>

        {/* Section 3: Parking Slot Type */}
        <SectionSpacer />
        <View style={styles.group}>
          <PickerButtonCell
            label="Parking Slot Type"
            value={SLOT_TYPE_OPTIONS[state.slotType] ?? SLOT_TYPE_OPTIONS[0]}
            onPress={() =>
              openPicker(
                'Parking Slot Type',
                SLOT_TYPE_OPTIONS,
                state.slotType,
                idx => setState(s => ({...s, slotType: idx})),
              )
            }
          />
        </View>

        {/* Section 4: X/Y/Z-Axis Threshold */}
        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="X-Axis Threshold"
            value={state.xThreshold}
            placeholder="6~19999"
            maxLength={5}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, xThreshold: t}))}
          />
          <View style={styles.line} />
          <TextFieldCell
            label="Y-Axis Threshold"
            value={state.yThreshold}
            placeholder="6~19999"
            maxLength={5}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, yThreshold: t}))}
          />
          <View style={styles.line} />
          <TextFieldCell
            label="Z-Axis Threshold"
            value={state.zThreshold}
            placeholder="6~19999"
            maxLength={5}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, zThreshold: t}))}
          />
        </View>
      </KeyboardFormScrollView>

      {picker ? (
        <OptionPickerModal
          visible
          title={picker.title}
          options={picker.options}
          selectedIndex={picker.selectedIndex}
          onSelect={picker.onSelect}
          onDismiss={() => setPicker(null)}
        />
      ) : null}
    </StackScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#e8e8e8',
    marginLeft: 15,
  },
});

export default ParkAdvancedSettingsScreen;