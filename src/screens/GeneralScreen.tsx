import React, {useCallback, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import TabScreenLayout from '../components/TabScreenLayout';
import NormalTextCell from '../components/cells/NormalTextCell';
import TextFieldCell from '../components/cells/TextFieldCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import {useTabBackToScan} from '../hooks/useTabBackToScan';
import {showToast} from '../utils/toast';
import {apiErrorMessage, waitForBleReady, readPromise, configPromise} from '../utils/smApi';
import MKSMInterface from '../sdk/MKSMInterface';
import MKSMInterfaceConfig from '../sdk/MKSMInterfaceConfig';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const GeneralScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const onBack = useTabBackToScan();
  const [loading, setLoading] = useState(true);
  const [heartbeatInterval, setHeartbeatInterval] = useState('');

  const readData = useCallback(async () => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      const res = await readPromise(MKSMInterface.read_heartbeat_interval as any);
      setHeartbeatInterval(String(res.interval ?? ''));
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
    const n = parseInt(heartbeatInterval, 10);
    if (!heartbeatInterval || Number.isNaN(n) || n < 1 || n > 14400) {
      Alert.alert(
        'Error',
        'Opps！Save failed. Please check the input characters and try again.',
      );
      return;
    }
    setLoading(true);
    try {
      await configPromise((s, f) =>
        MKSMInterfaceConfig.configHeartbeatInterval(n, s, f),
      );
      showToast('Success');
    } catch (e) {
      showToast(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <TabScreenLayout
      title="General"
      onBack={onBack}
      onSave={saveData}
      loading={loading}>
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="Bluetooth Broadcast Settings"
            showArrow
            onPress={() => navigation.navigate('BleSettings')}
          />
        </View>

        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="Heartbeat Interval"
            value={heartbeatInterval}
            placeholder="1~14400"
            unit="Mins"
            maxLength={5}
            keyboardType="number-pad"
            onChangeText={setHeartbeatInterval}
          />
        </View>
      </KeyboardFormScrollView>
    </TabScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
});

export default GeneralScreen;
