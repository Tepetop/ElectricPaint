import type { Curve, PoleCount } from '../types';
import {
  contactorSpec,
  dinSocketSpec,
  distSpec,
  fuseSwitchSpec,
  isolatorSpec,
  lampSpec,
  makeFactory,
  mcbSpec,
  meterSpec,
  rcboSpec,
  rcdSpec,
  spdSpec,
  type DeviceModel,
} from './helpers';

const eti = makeFactory('ETI');

const MCB_1P_CURRENTS = [2, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_MULTI_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;

function buildEtiMcbs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    const currents = poles === 1 ? MCB_1P_CURRENTS : MCB_MULTI_CURRENTS;
    for (const curve of ['B', 'C', 'D'] as const satisfies readonly Curve[]) {
      for (const currentA of currents) {
        if (poles === 4 && currentA === 6) continue;
        list.push(
          eti(`ETIMAT 6 ${poles}p ${curve}${currentA}`, 'ETIMAT 6', mcbSpec(poles, curve, currentA, 6)),
        );
      }
    }
  }
  return list;
}

function buildEtiRcds(): DeviceModel[] {
  const list: DeviceModel[] = [];
  const sens: readonly (readonly [30 | 100 | 300, string])[] = [
    [30, '0.03'],
    [100, '0.1'],
    [300, '0.3'],
  ];
  for (const poles of [2, 4] as const) {
    for (const currentA of [25, 40, 63] as const) {
      for (const [ma, code] of sens) {
        for (const rcdType of ['AC', 'A'] as const) {
          if (ma === 100 && currentA === 25) continue;
          list.push(
            eti(`EFI-P${poles} ${rcdType} ${currentA}/${code}`, 'EFI-P', rcdSpec(poles, currentA, rcdType, ma)),
          );
        }
      }
    }
  }
  // EFI-P Type F & Type B
  for (const poles of [2, 4] as const) {
    for (const currentA of [40, 63] as const) {
      list.push(eti(`EFI-P${poles} F ${currentA}/0.03`, 'EFI-P', rcdSpec(poles, currentA, 'F', 30)));
    }
  }
  for (const currentA of [40, 63] as const) {
    list.push(eti(`EFI-P4 B ${currentA}/0.03`, 'EFI-P', rcdSpec(4, currentA, 'B', 30)));
    list.push(eti(`EFI-P4 B ${currentA}/0.3`, 'EFI-P', rcdSpec(4, currentA, 'B', 300)));
  }
  return list;
}

function buildEtiRcbos(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // KZS-2M 2P 2M (Type A & AC, B & C, 6-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 13, 16, 20, 25, 32] as const) {
      list.push(
        eti(`KZS-2M A ${curve}${currentA}/0.03`, 'KZS-2M', rcboSpec(currentA, curve, 30, 'A', 2, 2, 6)),
      );
      list.push(
        eti(`KZS-2M AC ${curve}${currentA}/0.03`, 'KZS-2M', rcboSpec(currentA, curve, 30, 'AC', 2, 2, 6)),
      );
    }
  }
  // KZS-1M 1P+N 1M compact (Type A, B & C, 6-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 16, 20, 25, 32] as const) {
      list.push(
        eti(`KZS-1M A ${curve}${currentA}/0.03`, 'KZS-1M', rcboSpec(currentA, curve, 30, 'A', 2, 1, 6)),
      );
    }
  }
  // KZS-4M 3P+N 4M (Type A, B & C, 10-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [10, 16, 20, 25, 32] as const) {
      list.push(
        eti(`KZS-4M A ${curve}${currentA}/0.03`, 'KZS-4M', rcboSpec(currentA, curve, 30, 'A', 4, 4, 6)),
      );
    }
  }
  return list;
}

function buildEtiFrs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    for (const currentA of [25, 40, 63, 80, 100, 125] as const) {
      if (currentA === 25 && poles > 2) continue;
      list.push(eti(`SV ${poles}${currentA}`, 'SV', isolatorSpec(poles, currentA)));
    }
  }
  return list;
}

export const ETI_MODELS: DeviceModel[] = [
  ...buildEtiMcbs(),
  ...buildEtiRcds(),
  ...buildEtiRcbos(),
  ...buildEtiFrs(),

  // Rozłączniki bezpiecznikowe EFD 10 (10x38) i VLD01/VLD02 (D01/D02)
  eti('EFD 10 1p', 'EFD 10', fuseSwitchSpec(1, '10x38', 32, 1)),
  eti('EFD 10 2p', 'EFD 10', fuseSwitchSpec(2, '10x38', 32, 2)),
  eti('EFD 10 3p', 'EFD 10', fuseSwitchSpec(3, '10x38', 32, 3)),
  eti('EFD 10 3p+N', 'EFD 10', fuseSwitchSpec(4, '10x38', 32, 4)),
  eti('VLD01 1p', 'VLD01', fuseSwitchSpec(1, 'D01', 16, 2)),
  eti('VLD01 3p', 'VLD01', fuseSwitchSpec(3, 'D01', 16, 5)),
  eti('VLD02 1p', 'VLD02', fuseSwitchSpec(1, 'D02', 63, 2)),
  eti('VLD02 3p', 'VLD02', fuseSwitchSpec(3, 'D02', 63, 5)),

  // Styczniki modułowe ETICON R
  eti('R 20-20 230V', 'ETICON R', contactorSpec(20, '2Z', 1, '230V AC')),
  eti('R 25-40 230V', 'ETICON R', contactorSpec(25, '4Z', 2, '230V AC')),
  eti('R 25-22 230V', 'ETICON R', contactorSpec(25, '2Z+2R', 2, '230V AC')),
  eti('R 40-40 230V', 'ETICON R', contactorSpec(40, '4Z', 3, '230V AC')),
  eti('R 63-40 230V', 'ETICON R', contactorSpec(63, '4Z', 3, '230V AC')),
  eti('R 25-40 24V', 'ETICON R', contactorSpec(25, '4Z', 2, '24V AC/DC')),

  // Kontrolki faz SON / EVE
  eti('SON H-1R', 'EVE SON', lampSpec('1')),
  eti('SON H-3K', 'EVE SON', lampSpec('3')),

  // Ograniczniki przepięć ETITEC (T1+T2, T2, T3)
  eti('ETITEC EM T12 300/12,5 1+1', 'ETITEC', spdSpec(2, 'T1+T2', 2)),
  eti('ETITEC EM T12 300/12,5 3+1', 'ETITEC', spdSpec(4, 'T1+T2', 4)),
  eti('ETITEC M T2 300/20 1+1', 'ETITEC', spdSpec(2, 'T2', 2)),
  eti('ETITEC M T2 300/20 3+1', 'ETITEC', spdSpec(4, 'T2', 4)),
  eti('ETITEC M T23 300/10 1+1', 'ETITEC', spdSpec(2, 'T3', 2)),

  // Liczniki energii ETIMETR DEC
  eti('DEC-1', 'ETIMETR', meterSpec('1F', 45, 1)),
  eti('DEC-3', 'ETIMETR', meterSpec('3F', 80, 4)),
  eti('DEC-3MOD', 'ETIMETR', meterSpec('3F', 80, 4)),

  // Gniazda DIN EVE
  eti('EVE t-2P+Z P', 'EVE', dinSocketSpec('E', 3, 16)),
  eti('EVE t-2P+Z S', 'EVE', dinSocketSpec('F', 3, 16)),

  // Bloki rozdzielcze EDB
  eti('EDB-407', 'ETIBOX EDB', distSpec(4, 4, 125)),
  eti('EDB-411', 'ETIBOX EDB', distSpec(4, 6, 125)),
  eti('EDB-415', 'ETIBOX EDB', distSpec(4, 8, 125)),
];
