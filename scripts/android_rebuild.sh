#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
rm -rf android/app/.cxx android/app/build android/build \
  node_modules/react-native-ble-plx/android/build \
  node_modules/@react-native-async-storage/async-storage/android/build \
  node_modules/react-native-screens/android/build \
  node_modules/react-native-safe-area-context/android/build
npx react-native run-android "$@"
