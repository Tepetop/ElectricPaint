import type { Curve, PoleCount, RcdType } from '../types';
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

const eaton = makeFactory('Eaton');

const MCB_1P_CURRENTS = [2, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_MULTI_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;

function buildEatonMcbs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    const currents = poles === 1 ? MCB_1P_CURRENTS : MCB_MULTI_CURRENTS;
    for (const curve of ['B', 'C', 'D'] as const satisfies readonly Curve[]) {
      const series = curve === 'D' ? 'xPole PL7' : 'xPole PL6';
      const prefix = curve === 'D' ? 'PL7' : 'PL6';
      const ka = curve === 'D' ? 10 : 6;
      for (const currentA of currents) {
        if (poles === 4 && currentA === 6) continue;
        list.push(
          eaton(`${prefix}-${curve}${currentA}/${poles}`, series, mcbSpec(poles, curve, currentA, ka)),
        );
      }
    }
  }
  return list;
}

function buildEatonRcds(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // PF6 6kA: Type AC & A, 2P & 4P, 25/40/63A, 30/100/300mA
  const sensitivities: readonly (readonly [30 | 100 | 300, string])[] = [
    [30, '003'],
    [100, '01'],
    [300, '03'],
  ];
  for (const poles of [2, 4] as const) {
    for (const currentA of [25, 40, 63] as const) {
      for (const [ma, code] of sensitivities) {
        for (const rcdType of ['AC', 'A'] as const satisfies readonly RcdType[]) {
          if (ma === 100 && currentA === 25) continue;
          const suffix = rcdType === 'A' ? '-A' : '';
          list.push(
            eaton(`PF6-${currentA}/${poles}/${code}${suffix}`, 'xPole PF6', rcdSpec(poles, currentA, rcdType, ma)),
          );
        }
      }
    }
  }
  // PF7 10kA Type F (30mA, 2P & 4P)
  for (const poles of [2, 4] as const) {
    for (const currentA of [25, 40, 63] as const) {
      list.push(
        eaton(`PF7-${currentA}/${poles}/003-F`, 'xPole PF7', rcdSpec(poles, currentA, 'F', 30)),
      );
    }
  }
  // PFIM Type B (30mA & 300mA, 4P 40/63A)
  for (const currentA of [40, 63] as const) {
    list.push(eaton(`PFIM-${currentA}/4/003-B`, 'PFIM', rcdSpec(4, currentA, 'B', 30)));
    list.push(eaton(`PFIM-${currentA}/4/03-B`, 'PFIM', rcdSpec(4, currentA, 'B', 300)));
  }
  return list;
}

function buildEatonRcbos(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // PFL6 1P+N 2M (Type AC & A, B & C, 6-32A, 30mA)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 13, 16, 20, 25, 32] as const) {
      list.push(
        eaton(`PFL6-${currentA}/1N/${curve}/003`, 'xPole PFL6', rcboSpec(currentA, curve, 30, 'AC', 2, 2, 6)),
      );
      list.push(
        eaton(`PFL6-${currentA}/1N/${curve}/003-A`, 'xPole PFL6', rcboSpec(currentA, curve, 30, 'A', 2, 2, 6)),
      );
    }
  }
  // FRBm6 1P+N 2M 300mA & Type F 30mA
  for (const currentA of [10, 16, 20, 25, 32] as const) {
    list.push(
      eaton(`FRBm6-C${currentA}/1N/03-A`, 'FRBm6', rcboSpec(currentA, 'C', 300, 'A', 2, 2, 6)),
    );
    list.push(
      eaton(`FRBm6-B${currentA}/1N/003-F`, 'FRBm6', rcboSpec(currentA, 'B', 30, 'F', 2, 2, 6)),
    );
  }
  // FRBm6 3P+N 4M (4P, B & C, 10-32A, 30mA Type A)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [10, 16, 20, 25, 32] as const) {
      list.push(
        eaton(`FRBm6-${curve}${currentA}/3N/003-A`, 'FRBm6', rcboSpec(currentA, curve, 30, 'A', 4, 4, 6)),
      );
    }
  }
  return list;
}

function buildEatonFrs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const satisfies readonly PoleCount[]) {
    for (const currentA of [16, 25, 40, 63, 80, 100, 125] as const) {
      if (currentA === 125 && poles < 3) continue;
      list.push(eaton(`IS-${currentA}/${poles}`, 'xPole IS', isolatorSpec(poles, currentA)));
    }
  }
  return list;
}

export const EATON_MODELS: DeviceModel[] = [
  ...buildEatonMcbs(),
  ...buildEatonRcds(),
  ...buildEatonRcbos(),
  ...buildEatonFrs(),

  // Rozłączniki bezpiecznikowe D02 Z-SLS/CB
  eaton('Z-SLS/CB/1', 'Z-SLS/CB', fuseSwitchSpec(1, 'D02', 63, 2)),
  eaton('Z-SLS/CB/2', 'Z-SLS/CB', fuseSwitchSpec(2, 'D02', 63, 3)),
  eaton('Z-SLS/CB/3', 'Z-SLS/CB', fuseSwitchSpec(3, 'D02', 63, 5)),
  eaton('Z-SLS/CB/3+N', 'Z-SLS/CB', fuseSwitchSpec(4, 'D02', 63, 6)),

  // Styczniki modułowe Z-SCH
  eaton('Z-SCH230/1/25-20', 'Z-SCH', contactorSpec(25, '2Z', 1, '230V AC')),
  eaton('Z-SCH230/25-40', 'Z-SCH', contactorSpec(25, '4Z', 2, '230V AC')),
  eaton('Z-SCH230/25-22', 'Z-SCH', contactorSpec(25, '2Z+2R', 2, '230V AC')),
  eaton('Z-SCH230/40-40', 'Z-SCH', contactorSpec(40, '4Z', 3, '230V AC')),
  eaton('Z-SCH230/63-40', 'Z-SCH', contactorSpec(63, '4Z', 3, '230V AC')),
  eaton('Z-SCH24/25-40', 'Z-SCH', contactorSpec(25, '4Z', 2, '24V AC/DC')),

  // Kontrolki faz Z-EL
  eaton('Z-EL/R230', 'Z-EL', lampSpec('1')),
  eaton('Z-EL/G230', 'Z-EL', lampSpec('1')),
  eaton('Z-EL/3R230', 'Z-EL', lampSpec('3')),

  // Ograniczniki przepięć SPD xPole (T1+T2, T2, T3)
  eaton('SPBT12-280/2', 'SPBT12', spdSpec(2, 'T1+T2', 2)),
  eaton('SPBT12-280/3+NPE', 'SPBT12', spdSpec(4, 'T1+T2', 4)),
  eaton('SPBT12-280/4', 'SPBT12', spdSpec(4, 'T1+T2', 4)),
  eaton('SPCT2-280/2', 'SPCT2', spdSpec(2, 'T2', 2)),
  eaton('SPCT2-280/3+NPE', 'SPCT2', spdSpec(4, 'T2', 4)),
  eaton('SPCT2-280/4', 'SPCT2', spdSpec(4, 'T2', 4)),
  eaton('SPDT3-280/2', 'SPDT3', spdSpec(2, 'T3', 2)),

  // Liczniki energii
  eaton('Z-KWZ-1PH-25', 'Z-KWZ', meterSpec('1F', 25, 1)),
  eaton('EMD1P', 'EMD', meterSpec('1F', 40, 2)),
  eaton('EMD3P', 'EMD', meterSpec('3F', 80, 4)),

  // Gniazda DIN Z-SD
  eaton('Z-SD230', 'Z-SD', dinSocketSpec('F', 3, 16)),
  eaton('Z-SD230-BS', 'Z-SD', dinSocketSpec('E', 3, 16)),

  // Bloki rozdzielcze BPZ-KB
  eaton('BPZ-KB-6/160', 'xEnergy BPZ-KB', distSpec(1, 2, 160)),
  eaton('BPZ-KB-11/250', 'xEnergy BPZ-KB', distSpec(1, 3, 250)),
  eaton('BPZ-KB-4/80', 'xEnergy BPZ-KB', distSpec(4, 4, 80)),
  eaton('BPZ-KB-4/125', 'xEnergy BPZ-KB', distSpec(4, 6, 125)),
];
