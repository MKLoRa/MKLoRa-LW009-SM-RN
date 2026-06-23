import React, {useCallback, useState} from 'react';
import {Alert, StyleSheet, View} from 'react-native';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import StackScreenLayout from '../components/StackScreenLayout';
import NormalTextCell from '../components/cells/NormalTextCell';
import TextFieldCell from '../components/cells/TextFieldCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import {
  msbRead,
  msbConfig,
  apiErrorMessage,
  waitForBleReady,
} from '../utils/mksmApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const LoRaAppScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [timeSyncInterval, setTimeSyncInterval] = useState('');
  const [networkInterval, setNetworkInterval] = useState('');

  const readData = useCallback(async () => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      const timeRes = await msbRead.lorawanDevTimeSyncInterval();
      const netRes = await msbRead.lorawanNetworkCheckInterval();
      setTimeSyncInterval(
        timeRes.interval != null ? String(timeRes.interval) : '',
      );
      setNetworkInterval(
        netRes.interval != null ? String(netRes.interval) : '',
      );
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
    const t = parseInt(timeSyncInterval, 10);
    const n = parseInt(networkInterval, 10);
    if (
      !timeSyncInterval ||
      Number.isNaN(t) ||
      t < 0 ||
      t > 255 ||
      !networkInterval ||
      Number.isNaN(n) ||
      n < 0 ||
      n > 255
    ) {
      Alert.alert(
        'Error',
        'Opps！Save failed. Please check the input characters and try again.',
      );
      return;
    }
    setLoading(true);
    try {
      await msbConfig.lorawanDevTimeSyncInterval(t);
      await msbConfig.lorawanNetworkCheckInterval(n);
      showToast('Success');
    } catch (e) {
      showToast(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <StackScreenLayout
      title="Application Settings"
      onBack={() => navigation.goBack()}
      onSave={saveData}
      loading={loading}>
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="Message Type Settings"
            showArrow
            onPress={() => navigation.navigate('MessageType')}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="Time Sync Interval"
            value={timeSyncInterval}
            placeholder="0~255"
            unit="H"
            maxLength={3}
            onChangeText={setTimeSyncInterval}
          />
        </View>
        <SectionSpacer />
        <View style={styles.group}>
          <TextFieldCell
            label="Network Check Interval"
            value={networkInterval}
            placeholder="0~255"
            unit="H"
            maxLength={3}
            onChangeText={setNetworkInterval}
          />
        </View>
      </KeyboardFormScrollView>
    </StackScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
});

export default LoRaAppScreen;
