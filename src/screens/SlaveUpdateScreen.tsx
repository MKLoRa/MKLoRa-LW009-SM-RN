import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {useFocusEffect, useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import StackScreenLayout from '../components/StackScreenLayout';
import MKSMConnectModel from '../sdk/MKSMConnectModel';
import {
  isAndroidFirmwarePickerAvailable,
  listDocumentFirmwareFiles,
  pickFirmwareFileFromSystem,
} from '../native/MKSMNative';
import {
  slaveUpdateErrorMessage,
  updateSlaveFirmware,
} from '../utils/slaveUpdateApi';
import {showToast} from '../utils/toast';
import {RootStackParamList} from '../types/navigation';

type Nav = NativeStackNavigationProp<RootStackParamList, 'SlaveUpdate'>;

const SlaveUpdateScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [files, setFiles] = useState<string[]>([]);
  const updatingRef = useRef(false);

  const loadFiles = useCallback(async () => {
    try {
      const list = await listDocumentFirmwareFiles();
      setFiles(list);
    } catch {
      setFiles([]);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      navigation.setOptions({gestureEnabled: !busy});
      let cancelled = false;
      (async () => {
        setLoading(true);
        await loadFiles();
        if (!cancelled) {
          setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
        if (!busy) {
          navigation.setOptions({gestureEnabled: true});
        }
      };
    }, [busy, loadFiles, navigation]),
  );

  useEffect(() => {
    if (!busy) {
      return undefined;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [busy]);

  const finishUpdate = useCallback(() => {
    updatingRef.current = false;
    MKSMConnectModel.shared().setDfuInProgress(false);
    setBusy(false);
    setStatusText('');
  }, []);

  const startUpdate = async (fileName: string, filePath?: string) => {
    if (!fileName.trim()) {
      showToast('Firmware cannot be empty!');
      return;
    }
    if (updatingRef.current) {
      return;
    }

    MKSMConnectModel.shared().setDfuInProgress(true);
    updatingRef.current = true;
    setBusy(true);
    setStatusText('Sending...');

    try {
      await updateSlaveFirmware(fileName, filePath, {
        onTransferComplete: () => setStatusText('Waiting for result'),
      });
      showToast('Slave DFU successfully.');
      finishUpdate();
    } catch (e) {
      const message = slaveUpdateErrorMessage(e);
      setStatusText('Opps!Slave DFU Failed. Please try again!');
      showToast(message);
      setTimeout(() => {
        finishUpdate();
      }, 1000);
    }
  };

  const onSelectFile = (fileName: string) => {
    void startUpdate(fileName);
  };

  const onPickFromSystem = async () => {
    if (busy) {
      return;
    }
    try {
      const picked = await pickFirmwareFileFromSystem();
      if (!picked?.fileName) {
        return;
      }
      void startUpdate(picked.fileName, picked.filePath);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Failed to open file picker');
    }
  };

  const handleBack = () => {
    if (busy) {
      showToast('Firmware update in progress. Please wait.');
      return;
    }
    navigation.goBack();
  };

  return (
    <StackScreenLayout
      title="Slave Update"
      onBack={handleBack}
      loading={loading || busy}
      saving={busy}
      loadingText={statusText || (busy ? 'Sending...' : 'Reading...')}>
      <View style={styles.body}>
        {isAndroidFirmwarePickerAvailable() ? (
          <>
            <Pressable
              style={[styles.pickRow, busy && styles.rowDisabled]}
              onPress={() => void onPickFromSystem()}
              disabled={busy}>
              <Text style={styles.pickTitle}>Select firmware file</Text>
              <Text style={styles.pickHint}>Open system file manager (.zip)</Text>
            </Pressable>
            {files.length > 0 ? (
              <Text style={styles.sectionLabel}>Recent in app folder</Text>
            ) : null}
            <FlatList
              data={files}
              keyExtractor={item => item}
              renderItem={({item}) => (
                <Pressable
                  style={[styles.row, busy && styles.rowDisabled]}
                  onPress={() => onSelectFile(item)}
                  disabled={busy}>
                  <Text style={styles.fileName}>{item}</Text>
                </Pressable>
              )}
            />
          </>
        ) : (
          <FlatList
            data={files}
            keyExtractor={item => item}
            renderItem={({item}) => (
              <Pressable
                style={[styles.row, busy && styles.rowDisabled]}
                onPress={() => onSelectFile(item)}
                disabled={busy}>
                <Text style={styles.fileName}>{item}</Text>
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {Platform.OS === 'ios'
                  ? 'Place firmware .zip files in the app Documents folder (e.g. via Files app).'
                  : 'Place firmware .zip files in the app storage folder.'}
              </Text>
            }
          />
        )}
      </View>
    </StackScreenLayout>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, backgroundColor: '#fff'},
  pickRow: {
    paddingHorizontal: 15,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
    backgroundColor: '#f8fbff',
  },
  pickTitle: {fontSize: 16, color: '#2F84D0', fontWeight: '600'},
  pickHint: {fontSize: 13, color: '#666', marginTop: 4},
  sectionLabel: {
    fontSize: 13,
    color: '#999',
    paddingHorizontal: 15,
    paddingTop: 12,
    paddingBottom: 4,
  },
  row: {
    height: 44,
    paddingHorizontal: 15,
    justifyContent: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#eee',
  },
  rowDisabled: {opacity: 0.5},
  fileName: {fontSize: 15, color: '#333'},
  empty: {
    textAlign: 'center',
    color: '#999',
    marginTop: 32,
    paddingHorizontal: 24,
    fontSize: 14,
    lineHeight: 20,
  },
});

export default SlaveUpdateScreen;
