import React, {useCallback, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import TabScreenLayout from '../components/TabScreenLayout';
import KeyboardFormScrollView from '../components/KeyboardFormScrollView';
import NormalTextCell from '../components/cells/NormalTextCell';
import SectionSpacer from '../components/cells/SectionSpacer';
import {useTabBackToScan} from '../hooks/useTabBackToScan';
import {readLoRaPageState, apiErrorMessage, waitForBleReady} from '../utils/loraPageApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const LoRaScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const onBack = useTabBackToScan();
  const [loading, setLoading] = useState(true);
  const [networkStatus, setNetworkStatus] = useState('');
  const [connectionSummary, setConnectionSummary] = useState('');

  const readData = useCallback(async () => {
    setLoading(true);
    try {
      if (!(await waitForBleReady())) {
        showToast('The current connection device is in disconnect');
        return;
      }
      const data = await readLoRaPageState();
      setNetworkStatus(data.networkStatus);
      setConnectionSummary(data.connectionSummary);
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

  return (
    <TabScreenLayout title="LoRa" onBack={onBack} loading={loading}>
      <KeyboardFormScrollView style={styles.scroll}>
        <SectionSpacer />
        <View style={styles.group}>
          <NormalTextCell
            label="LoRaWAN Status"
            value={networkStatus}
            showArrow={false}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Connection Settings"
            value={connectionSummary}
            showArrow
            onPress={() => navigation.navigate('LoRaSettings')}
          />
          <View style={styles.line} />
          <NormalTextCell
            label="Application Settings"
            showArrow
            onPress={() => navigation.navigate('LoRaApp')}
          />
        </View>
      </KeyboardFormScrollView>
    </TabScreenLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {flex: 1},
  group: {backgroundColor: '#fff'},
  line: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#eee',
    marginLeft: 15,
  },
});

export default LoRaScreen;
