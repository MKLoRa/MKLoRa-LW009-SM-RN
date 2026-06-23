import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import StackScreenLayout from '../components/StackScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import StatusDigitRowCell from '../components/cells/StatusDigitRowCell';
import InfoButtonCell from '../components/cells/InfoButtonCell';
import DeviceInfoValueCell from '../components/cells/DeviceInfoValueCell';
import TextSwitchCell from '../components/cells/TextSwitchCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import MKSMConnectModel from '../sdk/MKSMConnectModel';
import {
  calibrationStatusDisplay,
  configParkingSystemLogs,
  pcbaStatusDisplay,
  readSelftest,
  selftestStatusDisplay,
  type SelftestState,
} from '../utils/selftestApi';
import {apiErrorMessage} from '../utils/mksmApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList, 'Selftest'>;

const DEFAULT: SelftestState = {
  htStatus: '0',
  slave: '0',
  pcbaStatus: '0',
  calibrationStatus: false,
  fwVersion: '',
  hwVersion: '',
  protocolVersion: '',
  logIsOn: false,
};

const SelftestScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [configuring, setConfiguring] = useState(false);
  const [state, setState] = useState<SelftestState>(DEFAULT);

  const loadData = useCallback(async (cancelled: () => boolean) => {
    setLoading(true);
    try {
      const data = await readSelftest();
      if (!cancelled()) {
        setState(data);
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
      if (MKSMConnectModel.shared().isDfuInProgress()) {
        return undefined;
      }
      let cancelled = false;
      loadData(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [loadData]),
  );

  const onLogSwitch = async (isOn: boolean) => {
    setConfiguring(true);
    try {
      await configParkingSystemLogs(isOn);
      setState(s => ({...s, logIsOn: isOn}));
    } catch (e) {
      showToast(apiErrorMessage(e));
      setState(s => ({...s, logIsOn: !isOn}));
    } finally {
      setConfiguring(false);
    }
  };

  return (
    <StackScreenLayout
      title="Selftest Interface"
      onBack={() => navigation.goBack()}
      loading={loading || configuring}
      loadingText={configuring ? 'Config...' : 'Reading...'}>
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <StatusDigitRowCell
            label="Selftest Status:"
            activeDigits={selftestStatusDisplay(state.htStatus, state.slave)}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <StatusDigitRowCell
            label="PCBA Status:"
            activeDigits={pcbaStatusDisplay(state.pcbaStatus)}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <StatusDigitRowCell
            label="Calibration Status:"
            activeDigits={calibrationStatusDisplay(state.calibrationStatus)}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <InfoButtonCell
            label="Parking FW Version"
            value={state.fwVersion || undefined}
            buttonTitle="DFU"
            onPress={() => navigation.navigate('SlaveUpdate')}
          />
        </View>
        <View style={styles.group}>
          <DeviceInfoValueCell
            label="Parking HW Version"
            value={state.hwVersion}
          />
        </View>
        <View style={styles.group}>
          <DeviceInfoValueCell
            label="Parking Protocol Version"
            value={state.protocolVersion}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <TextSwitchCell
            label="Parking System Logs"
            value={state.logIsOn}
            disabled={loading || configuring}
            onValueChange={onLogSwitch}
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
  bottom: {height: 24},
});

export default SelftestScreen;
