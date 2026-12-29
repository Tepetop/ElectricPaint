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

const abb = makeFactory('ABB');

const MCB_1P_CURRENTS = [2, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_MULTI_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;

function buildAbbMcbs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    const currents = poles === 1 ? MCB_1P_CURRENTS : MCB_MULTI_CURRENTS;
    for (const curve of ['B', 'C', 'D'] as const satisfies readonly Curve[]) {
      for (const currentA of currents) {
        if (poles === 4 && currentA === 6) continue;
        list.push(
          abb(`S20${poles}-${curve}${currentA}`, 'System pro M S200', mcbSpec(poles, curve, currentA, 6)),
        );
      }
    }
  }
  return list;
}

function buildAbbRcds(): DeviceModel[] {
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
            abb(`F20${poles} ${rcdType}-${currentA}/${code}`, 'F200', rcdSpec(poles, currentA, rcdType, ma)),
          );
        }
      }
    }
  }
  // F200 Type F & Type B
  for (const poles of [2, 4] as const) {
    for (const currentA of [40, 63] as const) {
      list.push(abb(`F20${poles} F-${currentA}/0.03`, 'F200', rcdSpec(poles, currentA, 'F', 30)));
    }
  }
  for (const currentA of [40, 63] as const) {
    list.push(abb(`F204 B-${currentA}/0.03`, 'F200', rcdSpec(4, currentA, 'B', 30)));
    list.push(abb(`F204 B-${currentA}/0.3`, 'F200', rcdSpec(4, currentA, 'B', 300)));
  }
  return list;
}

function buildAbbRcbos(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // DS201 1P+N 2M (Type A & AC, B & C, 6-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 13, 16, 20, 25, 32] as const) {
      list.push(
        abb(`DS201 ${curve}${currentA} A30`, 'DS201', rcboSpec(currentA, curve, 30, 'A', 2, 2, 6)),
      );
      list.push(
        abb(`DS201 ${curve}${currentA} AC30`, 'DS201', rcboSpec(currentA, curve, 30, 'AC', 2, 2, 6)),
      );
    }
  }
  // DS301C 1P+N 1M compact (Type A, B & C, 6-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 16, 20, 25, 32] as const) {
      list.push(
        abb(`DS301C ${curve}${currentA} A30`, 'DS301C 1M', rcboSpec(currentA, curve, 30, 'A', 2, 1, 6)),
      );
    }
  }
  // DS203NC 3P+N 4M (Type A, B & C, 10-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [10, 16, 20, 25, 32] as const) {
      list.push(
        abb(`DS203NC ${curve}${currentA} A30`, 'DS203NC 4P', rcboSpec(currentA, curve, 30, 'A', 4, 4, 6)),
      );
    }
  }
  return list;
}

function buildAbbFrs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    for (const currentA of [16, 25, 32, 40, 63] as const) {
      list.push(abb(`SD20${poles}/${currentA}`, 'SD200', isolatorSpec(poles, currentA)));
    }
  }
  // Higher ratings E200 / SD200 80-125A
  for (const poles of [2, 3, 4] as const) {
    for (const currentA of [80, 100, 125] as const) {
      list.push(abb(`E20${poles}/${currentA}r`, 'E200', isolatorSpec(poles, currentA)));
    }
  }
  return list;
}

export const ABB_MODELS: DeviceModel[] = [
  ...buildAbbMcbs(),
  ...buildAbbRcds(),
  ...buildAbbRcbos(),
  ...buildAbbFrs(),

  // Rozłączniki bezpiecznikowe E 90 10x38
  abb('E 91/32', 'E 90', fuseSwitchSpec(1, '10x38', 32, 1)),
  abb('E 92/32', 'E 90', fuseSwitchSpec(2, '10x38', 32, 2)),
  abb('E 93/32', 'E 90', fuseSwitchSpec(3, '10x38', 32, 3)),
  abb('E 94/32', 'E 90', fuseSwitchSpec(4, '10x38', 32, 4)),

  // Styczniki modułowe ESB
  abb('ESB20-20N-06', 'ESB', contactorSpec(20, '2Z', 1, '230V AC')),
  abb('ESB25-40N-06', 'ESB', contactorSpec(25, '4Z', 2, '230V AC')),
  abb('ESB25-22N-06', 'ESB', contactorSpec(25, '2Z+2R', 2, '230V AC')),
  abb('ESB40-40N-06', 'ESB', contactorSpec(40, '4Z', 3, '230V AC')),
  abb('ESB63-40N-06', 'ESB', contactorSpec(63, '4Z', 3, '230V AC')),
  abb('ESB25-40N-01', 'ESB', contactorSpec(25, '4Z', 2, '24V AC/DC')),

  // Kontrolki faz E219
  abb('E219-C', 'E219', lampSpec('1')),
  abb('E219-3CDE', 'E219', lampSpec('3')),

  // Ograniczniki przepięć SPD OVR (T1+T2, T2, T3)
  abb('OVR T1+2 1N 12.5-275s P QS', 'OVR', spdSpec(2, 'T1+T2', 2)),
  abb('OVR T1+2 3N 12.5-275s P QS', 'OVR', spdSpec(4, 'T1+T2', 4)),
  abb('OVR T2 1N 40-275s P QS', 'OVR', spdSpec(2, 'T2', 2)),
  abb('OVR T2 3N 40-275s P QS', 'OVR', spdSpec(4, 'T2', 4)),
  abb('OVR T3 1N 10-275 P QS', 'OVR', spdSpec(2, 'T3', 2)),

  // Liczniki energii EQmeters
  abb('B21 112-100', 'EQmeters B21', meterSpec('1F', 65, 2)),
  abb('B23 112-100', 'EQmeters B23', meterSpec('3F', 65, 4)),

  // Gniazda DIN M1175 / M1170
  abb('M1175', 'DIN', dinSocketSpec('F', 3, 16)),
  abb('M1170', 'DIN', dinSocketSpec('E', 3, 16)),

  // Bloki rozdzielcze DBL
  abb('DBL80', 'DBL', distSpec(1, 2, 80)),
  abb('DBL125', 'DBL', distSpec(1, 2, 125)),
  abb('DBL160', 'DBL', distSpec(1, 2, 160)),
];
