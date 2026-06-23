# MKLoRaWANSM

React Native 工程，对齐原生 **MKLoRaWAN-SM**（**LW009-SM**）SDK 与页面结构。

> **注意**：LW009-SM 与 LW006-SB 是不同产品线，仅部分功能/UI 相似。RN 工程以 `MKLoRaWAN-SM` 原生 SDK 为协议与页面唯一依据，不可照搬 SB/MP 命令字或页面集合。

## 路径

| 角色 | 路径 |
|------|------|
| RN 工程 | `/Users/aa/Desktop/RN/LoRa/MKLoRaWANSM` |
| 原生 PB SDK | `/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK` |

## LW009-SM 与 LW006-SB 差异摘要

| 项目 | LW009-SM | LW006-SB |
|------|----------|----------|
| 产品线 | LW004 定位标签 | LW006 定位传感器 |
| 扫描服务 UUID | `AA07` | `AA0D` |
| 广播数据 | Manufacturer 15B，头 `07AA` | Service Data 14B |
| Position | Bluetooth Fix + GPS Fix | 含 WIFI / Outdoor / LR·LC GPS 等 |
| Device Mode 子页 | Timing / Periodic / Motion | 另含 Standby 子页 |
| 无 | Local Data Sync、Indicator Settings、PIR/BXP 过滤子页等 | 有 |

## 协议层生成

从原生 SDK 重新生成 TypeScript 协议文件：

```bash
cd /Users/aa/Desktop/RN/LoRa/MKLoRaWANSM
python3 scripts/generate_operation_id.py
python3 scripts/generate_interface.py
python3 scripts/generate_task_adopter.py
node scripts/buildMKSMInterfaceConfig.mjs
```

或一键 bootstrap（从 SB 模板复制后，会替换为 PB 命名与 SDK 路径）：

```bash
python3 scripts/setup_pb_project.py
```

## 运行

```bash
npm install
cd ios && pod install && cd ..
npm run ios    # 或 npm run android
```

图片资源在 `assets/images/`（`pb_*` 前缀）。
