#!/usr/bin/env python3
"""Generate TaskOperationID.ts from MKSMOperationID.h"""
import re
from pathlib import Path

H_PATH = Path('/Users/aa/Desktop/MKLoRaApp/Modules/MKLoRaWAN-SM/MKLoRaWAN-SM/Classes/SDK/MKSMOperationID.h')
OUT = Path(__file__).resolve().parent.parent / 'src/sdk/TaskOperationID.ts'

text = H_PATH.read_text()
ids = re.findall(r'(mk_sm_\w+)', text)
seen: set[str] = set()
ordered: list[str] = []
for i in ids:
    if i not in seen:
        seen.add(i)
        ordered.append(i)

lines = [
    '/** Auto-generated from MKSMOperationID.h */',
    'export enum TaskOperationID {',
]
for name in ordered:
    lines.append(f'  {name} = "{name}",')
lines.append('}')
lines.append('')
OUT.write_text('\n'.join(lines))
print(f'Wrote {OUT} ({len(ordered)} ids)')
