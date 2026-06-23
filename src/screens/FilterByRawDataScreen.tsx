import React, {useCallback, useState} from 'react';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {StyleSheet, View} from 'react-native';
import StackScreenLayout from '../components/StackScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import NormalTextCell from '../components/cells/NormalTextCell';
import TextSwitchCell from '../components/cells/TextSwitchCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import {
  apiErrorMessage,
  configBxpAccFilter,
  configBxpDeviceInfoFilter,
  configBxpThFilter,
  readFilterTypeStatus,
  waitForBleReady,
} from '../utils/filterDeviceApi';
import type {FilterTypeStatus} from '../utils/filterRawDataModel';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const DEFAULT_STATUS: FilterTypeStatus = {
  iBeacon: false,
  uid: false,
  url: false,
  tlm: false,
  bxpBeacon: false,
  bxpDeviceInfo: false,
  bxpAcc: false,
  bxpTH: false,
  bxpButton: false,
  bxpTag: false,
  pir: false,
  other: false,
};

const FilterByRawDataScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [configuring, setConfiguring] = useState(false);
  const [status, setStatus] = useState<FilterTypeStatus>(DEFAULT_STATUS);

  const readData = useCallback(async (cancelled: () => boolean) => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        if (!cancelled()) {
          showToast('The current connection device is in disconnect');
        }
        return;
      }
      const data = await readFilterTypeStatus();
      if (!cancelled()) {
        setStatus(data);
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

  const busy = loading || configuring;
  const onOff = (v: boolean) => (v ? 'ON' : 'OFF');

  const configSwitch = async (
    fn: (on: boolean) => Promise<void>,
    key: keyof FilterTypeStatus,
    on: boolean,
  ) => {
    setConfiguring(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      await fn(on);
      setStatus(s => ({...s, [key]: on}));
      showToast('Success');
    } catch (e) {
      showToast(apiErrorMessage(e));
      // 失败时重新读取恢复状态
      try {
        const data = await readFilterTypeStatus();
        setStatus(data);
      } catch {
        // ignore
      }
    } finally {
      setConfiguring(false);
    }
  };

  return (
    <StackScreenLayout
      title="Filter by Raw Data"
      onBack={() => navigation.goBack()}
      loading={busy}>
      <KeyboardFormScrollView style={styles.scroll}>
        {/* Section 0: 带右箭头的列表项 */}
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="iBeacon"
            value={onOff(status.iBeacon)}
            showArrow
            onPress={() => navigation.navigate('FilterByBeacon', {variant: 'beacon'})}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Eddystone-UID"
            value={onOff(status.uid)}
            showArrow
            onPress={() => navigation.navigate('FilterByUID')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Eddystone-URL"
            value={onOff(status.url)}
            showArrow
            onPress={() => navigation.navigate('FilterByURL')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Eddystone-TLM"
            value={onOff(status.tlm)}
            showArrow
            onPress={() => navigation.navigate('FilterByTLM')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="BXP-iBeacon"
            value={onOff(status.bxpBeacon)}
            showArrow
            onPress={() => navigation.navigate('FilterByBeacon', {variant: 'bxp'})}
          />
        </View>

        {/* Section 1: 开关项 */}
        <SectionSpacer />
        <View style={styles.group}>
          <TextSwitchCell
            label="BXP - Device Info"
            value={status.bxpDeviceInfo}
            disabled={busy}
            onValueChange={v =>
              configSwitch(configBxpDeviceInfoFilter, 'bxpDeviceInfo', v)
            }
          />
          <View style={styles.line} />
          <TextSwitchCell
            label="BXP - ACC"
            value={status.bxpAcc}
            disabled={busy}
            onValueChange={v =>
              configSwitch(configBxpAccFilter, 'bxpAcc', v)
            }
          />
          <View style={styles.line} />
          <TextSwitchCell
            label="BXP - T&H"
            value={status.bxpTH}
            disabled={busy}
            onValueChange={v =>
              configSwitch(configBxpThFilter, 'bxpTH', v)
            }
          />
        </View>

        {/* Section 2: 带右箭头的列表项 */}
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="BXP - Button"
            value={onOff(status.bxpButton)}
            showArrow
            onPress={() => navigation.navigate('FilterByBXPButton')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="BXP - Tag"
            value={onOff(status.bxpTag)}
            showArrow
            onPress={() => navigation.navigate('FilterByBXPTag')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="MK - PIR"
            value={onOff(status.pir)}
            showArrow
            onPress={() => navigation.navigate('FilterByPir')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Other"
            value={onOff(status.other)}
            showArrow
            onPress={() => navigation.navigate('FilterByOther')}
          />
        </View>

        <View style={styles.bottom} />
      </KeyboardFormScrollView>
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
  bottom: {height: 24},
});

export default FilterByRawDataScreen;