#!/usr/bin/env python3
"""Bootstrap MKLoRaWANSM from MKLoRaWANSM template + native MKLoRaWAN-SM SDK."""
from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PB_SDK = Path(
    '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK'
)
RN_ASSETS = ROOT / 'assets/images'

SDK_RENAMES = {
    'MKSMCentralManager.ts': 'MKSMCentralManager.ts',
    'MKSMConnectModel.ts': 'MKSMConnectModel.ts',
    'MKSMSDKDefines.ts': 'MKSMSDKDefines.ts',
    'MKSMSDKDataAdopter.ts': 'MKSMSDKDataAdopter.ts',
    'MKSMConfigSupport.ts': 'MKSMConfigSupport.ts',
    'MKSMFTaskAdopter.ts': 'MKSMFTaskAdopter.ts',
    'MKSMInterface.ts': 'MKSMInterface.ts',
    'MKSMInterfaceConfig.ts': 'MKSMInterfaceConfig.ts',
}

UTIL_RENAMES = {
    'smApi.ts': 'smApi.ts',
    'smScanAdvertisement.ts': 'smScanAdvertisement.ts',
    'smSession.ts': 'smSession.ts',
}

NATIVE_RENAMES = {
    'MKSMNative.ts': 'MKSMNative.ts',
}

SCRIPT_RENAMES = {
    'buildMKSMInterfaceConfig.mjs': 'buildMKSMInterfaceConfig.mjs',
}

CONTENT_SUBS = [
    ('MKLoRaWAN-SM', 'MKLoRaWAN-SM'),
    ('MKLoRaWANSM', 'MKLoRaWANSM'),
    ('LW006-SB', 'LW009-SM'),
    ('LW006_SB', 'LW009_SM'),
    ('LW006-PB', 'LW009-SM'),
    ('LW006_PB', 'LW009_SM'),
    ('LW006', 'LW009-SM'),
    ('MKSMInterfaceConfig', 'MKSMInterfaceConfig'),
    ('MKSMConfigSupport', 'MKSMConfigSupport'),
    ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
    ('MKSMFTaskAdopter', 'MKSMFTaskAdopter'),
    ('MKSMConnectModel', 'MKSMConnectModel'),
    ('MKSMCentralManager', 'MKSMCentralManager'),
    ('MKSMInterface', 'MKSMInterface'),
    ('MKSMSDKDefines', 'MKSMSDKDefines'),
    ('MKSMNative', 'MKSMNative'),
    ('MKSMDfu', 'MKSMDfu'),
    ('mk_sm_', 'mk_sm_'),
    ('smApi', 'smApi'),
    ('smScanAdvertisement', 'smScanAdvertisement'),
    ('smSession', 'smSession'),
    ('sm_scan_', 'sm_scan_'),
    ('sm_lora_', 'sm_lora_'),
    ('sm_setting_', 'sm_setting_'),
    ('sm_bleSettings_', 'sm_bleSettings_'),
    ('sm_device_', 'sm_device_'),
    ('sm_about', 'sm_about'),
    ('sm_switch', 'sm_switch'),
    ('sm_slotSave', 'sm_slotSave'),
    ('sm_goNext', 'sm_goNext'),
    ('sm_sync_', 'sm_sync_'),
    ('sm_export_', 'sm_export_'),
    ('sm_delete_', 'sm_delete_'),
    ('sm_debugger', 'sm_debugger'),
    ('mk_sm_passwordKey', 'mk_sm_passwordKey'),
    ('com.mklorawansm', 'com.mklorawansm'),
    ('MKSM', 'MKSM'),
    ('MokoSM', 'MokoSM'),
    ('buildMKSMInterfaceConfig', 'buildMKSMInterfaceConfig'),
    ('MKSMOperationID', 'MKSMOperationID'),
    ('MKSMTaskAdopter', 'MKSMTaskAdopter'),
    ('MKSMInterface+MKSMConfig', 'MKSMInterface+MKSMConfig'),
    ('MKSMInterface.m', 'MKSMInterface.m'),
    ('MKSMInterface.h', 'MKSMInterface.h'),
    ('+ \\(void\\)sb_', '+ \\(void\\)pb_'),
    ('\\+ \\(void\\)sb_', '+ (void)sm_'),
    ('peripheral.sm_', 'peripheral.sm_'),
    ('extractPb', 'extractPb'),
    ('getPbScan', 'getPbScan'),
    ('PB_ADV_PAYLOAD', 'PB_ADV_PAYLOAD'),
    ('MKSMSDKDefines', 'MKSMSDKDefines'),
    ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
]


def copy_assets():
    RN_ASSETS.mkdir(parents=True, exist_ok=True)
    for src in RN_ASSETS.glob('sb_*'):
        dest = RN_ASSETS / src.name.replace('sb_', 'pb_', 1)
        if not dest.exists():
            shutil.copy2(src, dest)
    print(f'Copied sb_* assets to pb_* under {RN_ASSETS}')


def rename_ios_project():
    ios = ROOT / 'ios'
    renames = [
        (ios / 'MKLoRaWANSM', ios / 'MKLoRaWANSM'),
        (ios / 'MKLoRaWANSM.xcodeproj', ios / 'MKLoRaWANSM.xcodeproj'),
        (ios / 'MKLoRaWANSM.xcworkspace', ios / 'MKLoRaWANSM.xcworkspace'),
        (ios / 'MKLoRaWANSM' / 'MKSMNative.h', ios / 'MKLoRaWANSM' / 'MKSMNative.h'),
        (ios / 'MKLoRaWANSM' / 'MKSMNative.m', ios / 'MKLoRaWANSM' / 'MKSMNative.m'),
    ]
    for old, new in renames:
        if old.exists() and not new.exists():
            old.rename(new)
            print(f'Renamed {old.name} -> {new.name}')


def rename_android_package():
    java_root = ROOT / 'android/app/src/main/java'
    old = java_root / 'com/mklorawansb'
    new = java_root / 'com/mklorawanpb'
    if old.exists() and not new.exists():
        new.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(old), str(new))
    if new.exists():
        renames = [
            ('MKSMNativePackage.java', 'MKSMNativePackage.java'),
            ('MKSMNativeModule.java', 'MKSMNativeModule.java'),
            ('MKSMDfuService.java', 'MKSMDfuService.java'),
        ]
        for old_name, new_name in renames:
            op = new / old_name
            np = new / new_name
            if op.exists() and not np.exists():
                op.rename(np)


def rename_sdk_files():
    sdk = ROOT / 'src/sdk'
    for old, new in SDK_RENAMES.items():
        p = sdk / old
        if p.exists():
            p.rename(sdk / new)
    utils = ROOT / 'src/utils'
    for old, new in UTIL_RENAMES.items():
        p = utils / old
        if p.exists():
            p.rename(utils / new)
    nat = ROOT / 'src/native'
    for old, new in NATIVE_RENAMES.items():
        p = nat / old
        if p.exists():
            p.rename(nat / new)
    scripts = ROOT / 'scripts'
    for old, new in SCRIPT_RENAMES.items():
        p = scripts / old
        if p.exists():
            p.rename(scripts / new)


def apply_content_subs(path: Path):
    if path.name != 'Podfile' and path.suffix not in {
        '.ts', '.tsx', '.js', '.mjs', '.json', '.gradle', '.xml', '.plist',
        '.m', '.mm', '.h', '.kt', '.java', '.md', '.py', '.swift', '.pbxproj',
        '.xcscheme', '.xcworkspacedata', '.storyboard',
    }:
        return
    try:
        text = path.read_text(encoding='utf-8')
    except (UnicodeDecodeError, OSError):
        return
    orig = text
    for a, b in CONTENT_SUBS:
        text = text.replace(a, b)
    if text != orig:
        path.write_text(text, encoding='utf-8')


def walk_apply_subs():
    skip = {'node_modules', '.git', 'build', 'Pods', '.gradle', '.cxx'}
    for p in ROOT.rglob('*'):
        if p.is_dir():
            continue
        if any(s in p.parts for s in skip):
            continue
        apply_content_subs(p)


def patch_package_json():
    pkg = ROOT / 'package.json'
    data = pkg.read_text()
    data = data.replace('"name": "MKLoRaWANSB"', '"name": "MKLoRaWANSM"')
    pkg.write_text(data)
    (ROOT / 'app.json').write_text(
        '{"name": "MKLoRaWANSM", "displayName": "LW009-SM"}\n'
    )


def patch_podfile():
    podfile = ROOT / 'ios' / 'Podfile'
    if podfile.exists():
        text = podfile.read_text()
        text = text.replace("target 'MKLoRaWANSB'", "target 'MKLoRaWANSM'")
        podfile.write_text(text)
    scheme_old = (
        ROOT
        / 'ios'
        / 'MKLoRaWANSM.xcodeproj'
        / 'xcshareddata'
        / 'xcschemes'
        / 'MKLoRaWANSB.xcscheme'
    )
    scheme_new = scheme_old.with_name('MKLoRaWANSM.xcscheme')
    if scheme_old.exists() and not scheme_new.exists():
        scheme_old.rename(scheme_new)


def patch_generators():
    pb_module = (
        '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK'
    )
    patches = {
        ROOT / 'scripts/generate_operation_id.py': [
            (
                "H_PATH = Path(\n    '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMOperationID.h'\n)",
                f"H_PATH = Path('{pb_module}/MKSMOperationID.h')",
            ),
            ("'/** Auto-generated from MKSMOperationID.h */'", "'/** Auto-generated from MKSMOperationID.h */'"),
            ('mk_sm_', 'mk_sm_'),
        ],
        ROOT / 'scripts/generate_interface.py': [
            (
                "M_PATH = Path(\n    '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMInterface.m'\n)",
                f"M_PATH = Path('{pb_module}/MKSMInterface.m')",
            ),
            (
                "H_PATH = Path(\n    '/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMInterface.h'\n)",
                f"H_PATH = Path('{pb_module}/MKSMInterface.h')",
            ),
            ("OUT = Path(__file__).resolve().parent.parent / 'src/sdk/MKSMInterface.ts'", "OUT = Path(__file__).resolve().parent.parent / 'src/sdk/MKSMInterface.ts'"),
            ("'/** Auto-generated from MKSMInterface.m */'", "'/** Auto-generated from MKSMInterface.m */'"),
            ('import MKSMCentralManager from "./MKSMCentralManager";', 'import MKSMCentralManager from "./MKSMCentralManager";'),
            ('const central = () => MKSMCentralManager.shared();', 'const central = () => MKSMCentralManager.shared();'),
            ('export const MKSMInterface = {', 'export const MKSMInterface = {'),
            ('export default MKSMInterface;', 'export default MKSMInterface;'),
            ('mk_sm_', 'mk_sm_'),
            ('+ \\(void\\)sb_', '+ \\(void\\)pb_'),
            ("for m in re.finditer(r'\\+ \\(void\\)sb_(\\w+?)WithSucBlock:', src):", "for m in re.finditer(r'+ \\(void\\)pb_(\\w+?)WithSucBlock:', src):"),
            ("r'\\+ \\(void\\)sb_(\\w+?)WithSucBlock:", "r'+ \\(void\\)pb_(\\w+?)WithSucBlock:"),
            ("for name in re.findall(r'\\+ \\(void\\)sb_(\\w+?)WithSucBlock', h):", "for name in re.findall(r'+ \\(void\\)pb_(\\w+?)WithSucBlock', h):"),
        ],
        ROOT / 'scripts/generate_task_adopter.py': [
            (
                "M_PATH = Path('/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMTaskAdopter.m')",
                f"M_PATH = Path('{pb_module}/MKSMTaskAdopter.m')",
            ),
            ("OUT_PATH = Path(__file__).resolve().parent.parent / 'src/sdk/MKSMFTaskAdopter.ts'", "OUT_PATH = Path(__file__).resolve().parent.parent / 'src/sdk/MKSMFTaskAdopter.ts'"),
            ("'''Generate MKSMFTaskAdopter.ts from MKSMTaskAdopter.m'''", "'''Generate MKSMFTaskAdopter.ts from MKSMTaskAdopter.m'''"),
            ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
            ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
            ('mk_sm_', 'mk_sm_'),
        ],
        ROOT / 'scripts/buildMKSMInterfaceConfig.mjs': [
            (
                "'/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMInterface+MKSMConfig.m'",
                f"'{pb_module}/MKSMInterface+MKSMConfig.m'",
            ),
            ("path.join(__dirname, '../src/sdk/MKSMInterfaceConfig.ts')", "path.join(__dirname, '../src/sdk/MKSMInterfaceConfig.ts')"),
            ('MKSMInterfaceConfig.ts', 'MKSMInterfaceConfig.ts'),
            ('MKSMInterface+MKSMConfig.m', 'MKSMInterface+MKSMConfig.m'),
            ('/\\+ \\(void\\)sb_/', '/\\+ \\(void\\)pb_/'),
            ('+ (void)sb_', '+ (void)sm_'),
            ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
            ('MKSMSDKDataAdopter', 'MKSMSDKDataAdopter'),
            ('MKSMConfigSupport', 'MKSMConfigSupport'),
            ('mk_sm_', 'mk_sm_'),
        ],
    }
    for path, subs in patches.items():
        if not path.exists():
            print(f'Skip missing generator: {path}')
            continue
        text = path.read_text()
        for a, b in subs:
            text = text.replace(a, b)
        path.write_text(text)


def run_generators():
    for name in [
        'generate_operation_id.py',
        'generate_interface.py',
        'generate_task_adopter.py',
    ]:
        script = ROOT / 'scripts' / name
        if script.exists():
            subprocess.run([sys.executable, str(script)], check=True, cwd=ROOT)
    mjs = ROOT / 'scripts/buildMKSMInterfaceConfig.mjs'
    if mjs.exists():
        subprocess.run(['node', str(mjs)], check=True, cwd=ROOT)


def update_sdk_index():
    idx = ROOT / 'src/sdk/index.ts'
    idx.write_text(
        "export {\n"
        "  default as MKSMCentralManager,\n"
        "  NOTIFICATIONS,\n"
        "  type TabBarDisconnectListener,\n"
        "} from './MKSMCentralManager';\n"
        "export {default as MKSMConnectModel} from './MKSMConnectModel';\n"
        "export {default as MKSMInterface} from './MKSMInterface';\n"
        "export {default as MKSMInterfaceConfig} from './MKSMInterfaceConfig';\n"
        "export * from './MKSMConfigSupport';\n"
        "export {TaskOperationID} from './TaskOperationID';\n"
        "export * from './MKSMSDKDefines';\n"
        "export * from './MKSMSDKDataAdopter';\n"
        "export {\n"
        "  buildReadCommand,\n"
        "  buildWriteCommand,\n"
        "  buildPasswordCommand,\n"
        "  buildPacketReadCommand,\n"
        "  buildPacketWriteCommand,\n"
        "  buildDeviceTimeCommand,\n"
        "  normalizeCmd,\n"
        "} from './protocol/CommandBuilder';\n"
        "export * from './MKSMFTaskAdopter';\n"
    )


def main():
    copy_assets()
    rename_sdk_files()
    rename_ios_project()
    walk_apply_subs()
    patch_package_json()
    patch_podfile()
    patch_generators()
    rename_android_package()
    walk_apply_subs()
    run_generators()
    walk_apply_subs()
    update_sdk_index()
    print('PB project bootstrap done.')


if __name__ == '__main__':
    main()
