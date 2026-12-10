# MKLoRaWANSM (LW009-SM) — React Native App

React Native cross-platform configuration app (iOS + Android) for the **LW009-SM** device. The BLE SDK and page structure are ported from the native iOS module `MKLoRaWAN-SM`.

| Item | Value |
| --- | --- |
| Product | LW009-SM |
| Protocol | LW009-SM native SDK |
| RN project | `MKLoRaWANSM` |
| SDK prefix | `MKSM` (`mk_sm_*`) |
| Scan service UUID | `AA13` |
| Command characteristic | `AA02` |
| Native reference | `/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM` |

## Design instructions

The BLE layer mirrors the native SDK and lives in `src/sdk/`:

- `MKSMCentralManager` — global manager: Bluetooth state, scanning, connection, the serial task queue and notification callbacks.
- `MKSMInterface` — read commands and data parsing after the device is connected.
- `MKSMInterfaceConfig` — configuration (write) commands.
- `MKSMTaskAdopter` — frame parsing and task-ID mapping.
- `MKSMSDKDefines` — protocol constants and enums.
- `MKSMConnectModel` — connection/session state.

## Scanning Stage

In this stage `MKSMCentralManager` scans and parses the advertisement data of LW009-SM devices.

```ts
import MKSMCentralManager from './src/sdk/MKSMCentralManager';

const manager = MKSMCentralManager.shared();
manager.delegate = {
  mk_sm_receiveDevice: device => {
    console.log(device.deviceName, device.macAddress, device.rssi, device.voltage);
  },
};
await manager.startScan();
// Stop when the device list is ready.
manager.stopScan();
```

## Connection Stage

The advertisement data includes whether the device requires a password (`needPassword`). Pass an 8-character password when required; otherwise connect without a password.

```ts
await manager.connectPeripheral(device.id);              // no password
await manager.connectPeripheral(device.id, '12345678');  // password required
```

```ts
await manager.disconnect();
```

# Get Started

### Development environment

- Node.js >= 22 and npm.
- iOS: Xcode + CocoaPods; run `cd ios && pod install` before building.
- Android: Android Studio (SDK 36), JDK 17+ and USB debugging enabled on the phone.

### Install and run

```bash
cd /Users/aa/Desktop/RN/LoRa/MKLoRaWANSM
npm install
npm start
```

In another terminal:

```bash
npm run ios      # iOS
# or
npm run android  # Android
```

On Android, if Metro cannot connect, run `npm run android:reverse` and build again. Grant Bluetooth and location / nearby-devices permissions on first launch.

## Start Developing

### Get the shared instance of the manager

```ts
const manager = MKSMCentralManager.shared();
```

### 1. Scan for devices

```ts
manager.delegate = {
  mk_sm_receiveDevice: device => {
    // device: ScannedDeviceModel
  },
};
await manager.startScan();
manager.stopScan();
```

### 2. Connect to a device

```ts
try {
  const device = await manager.connectPeripheral(deviceId, password);
  // connected
} catch (error) {
  // connection failed
}
```

### 3. Monitor the connection state

```ts
const status = manager.connectStatus;        // CentralConnectStatus
const bluetooth = manager.centralStatus();   // CentralManagerStatus
```

```ts
manager.setTabBarDisconnectListener({
  onDisconnectType: type => {
    // mk_sm_deviceDisconnectTypeNotification
  },
  onConnectStateChanged: () => {
    // mk_sm_peripheralConnectStateChangedNotification
  },
  onCentralStateChanged: () => {
    // mk_sm_centralManagerStateChangedNotification
  },
});
```

The raw notification names are exported as well:

```ts
import {NOTIFICATIONS} from './src/sdk/MKSMCentralManager';
// NOTIFICATIONS.connectStateChanged / centralStateChanged / deviceDisconnectType
```

### 4. Read and configure the device

After the device is connected, use the helpers in `MKSMInterface` (reads) and `MKSMInterfaceConfig` (configuration). They are thin wrappers around the manager's serial task queue:

```ts
manager.addTaskWithTaskID(
  operationID,
  commandHex,
  response => {
    // response.result contains the parsed data
  },
  error => {
    // handle the error
  },
);
```

Read and config helpers follow the native block pattern: `helper(sucBlock, failedBlock)`.

### 5. Monitor device logs

```ts
manager.logDelegate = {
  mk_sm_receiveLog: log => {
    console.log(log);
  },
};
manager.notifyLogData(true);
```

## SDK code generation

Regenerate the TypeScript protocol layer from the native SDK after updating the native module:

```bash
python3 scripts/generate_operation_id.py
python3 scripts/generate_interface.py
python3 scripts/generate_task_adopter.py
node scripts/buildMKSMInterfaceConfig.mjs
```

## Project notes

- LW009-SM and LW006-SB are different product lines. Use the SM native SDK as the only reference for commands and pages.
- Advertisement: scanned by service `AA13`.
- Position: Bluetooth Fix + GPS Fix. Device modes: Timing / Periodic / Motion.
- No Local Data Sync or Indicator Settings pages.
- Includes Park settings and slave update (SlaveUpdateScreen), which are SM-specific.
- `react-native-ble-plx` is patched through `patch-package`; run `npm run android:rebuild` after changing the patch.

# Change log

* 20261210 Rewrite the README in English;
