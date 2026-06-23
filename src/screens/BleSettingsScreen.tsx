import React, {useCallback, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import StackScreenLayout from '../components/StackScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import TextFieldCell from '../components/cells/TextFieldCell';
import TextSwitchCell from '../components/cells/TextSwitchCell';
import NormalTextCell from '../components/cells/NormalTextCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import ChangePasswordModal from '../components/ChangePasswordModal';
import BroadcastTxPowerCell from '../components/BroadcastTxPowerCell';
import {TxPower} from '../sdk/MKSMSDKDefines';
import {
  configBlePassword,
  configBleSettings,
  readBleSettings,
} from '../utils/bleSettingsApi';
import {
  type BleSettingsState,
  SAVE_VALIDATION_MSG_BLE_SETTINGS,
} from '../utils/bleSettingsModel';
import {apiErrorMessage} from '../utils/smApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const DEFAULT_STATE: BleSettingsState = {
  advName: '',
  interval: '',
  timeout: '',
  needPassword: false,
  txPower: TxPower.Neg4dBm,
};

const BleSettingsScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<BleSettingsState>(DEFAULT_STATE);
  const [passwordModal, setPasswordModal] = useState(false);
  const [settingPassword, setSettingPassword] = useState(false);

  const readData = useCallback(async (cancelled: () => boolean) => {
    setLoading(true);
    try {
      const data = await readBleSettings();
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
      let cancelled = false;
      readData(() => cancelled);
      return () => {
        cancelled = true;
      };
    }, [readData]),
  );

  const onSave = async () => {
    setSaving(true);
    try {
      await configBleSettings(state);
      showToast('Success');
    } catch (e) {
      const msg = apiErrorMessage(e);
      if (msg === SAVE_VALIDATION_MSG_BLE_SETTINGS) {
        Alert.alert('Error', msg);
      } else {
        showToast(msg);
      }
    } finally {
      setSaving(false);
    }
  };

  const onChangePassword = async (password: string) => {
    setPasswordModal(false);
    setSettingPassword(true);
    try {
      await configBlePassword(password);
      showToast('Success');
    } catch (e) {
      showToast(apiErrorMessage(e));
    } finally {
      setSettingPassword(false);
    }
  };

  const busy = loading || saving || settingPassword;

  return (
    <StackScreenLayout
      title="Bluetooth Settings"
      onBack={() => navigation.goBack()}
      onSave={onSave}
      loading={busy}
      saving={saving}>
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="ADV Name"
            value={state.advName}
            placeholder="0 ~ 16Characters"
            maxLength={16}
            onChangeText={t => setState(s => ({...s, advName: t}))}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="ADV Interval"
            value={state.interval}
            placeholder="1 ~ 100"
            unit="x 100ms"
            maxLength={3}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, interval: t}))}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="Broadcast Timeout"
            value={state.timeout}
            placeholder="1 ~ 60"
            unit="Mins"
            maxLength={2}
            keyboardType="number-pad"
            onChangeText={t => setState(s => ({...s, timeout: t}))}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <TextSwitchCell
            label="Login Password"
            value={state.needPassword}
            onValueChange={v => setState(s => ({...s, needPassword: v}))}
            disabled={busy}
          />
        </View>

        {state.needPassword ? (
          <>
            <SectionSpacer />
            <View style={styles.group}>
              <NormalTextCell
                label="Change Password"
                showArrow
                onPress={() => setPasswordModal(true)}
              />
            </View>
          </>
        ) : null}

        <SectionSpacer />
        <BroadcastTxPowerCell
          value={state.txPower}
          onChange={txPower => setState(s => ({...s, txPower}))}
        />

        <View style={styles.bottom} />
      </KeyboardFormScrollView>

      <ChangePasswordModal
        visible={passwordModal}
        onCancel={() => setPasswordModal(false)}
        onConfirm={onChangePassword}
      />
    </StackScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
  bottom: {height: 24},
});

export default BleSettingsScreen;
