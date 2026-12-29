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
  pad2,
  rcboSpec,
  rcdSpec,
  spdSpec,
  type DeviceModel,
} from './helpers';

const hager = makeFactory('Hager');

const MCB_1P_CURRENTS = [2, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_2P_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_3P_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_4P_CURRENTS = [10, 13, 16, 20, 25, 32, 40, 50, 63] as const;

function hagerMcbId(poles: PoleCount, curve: Curve, currentA: number): string {
  const rating = pad2(currentA);
  if (curve === 'D') return `NDN${poles}${rating}`;
  const prefix = curve === 'B' ? 'MBN' : 'MCN';
  // Preserve legacy 1P/3P E-suffix IDs and modern Bi-Connect 2P/4P references
  if (poles === 1 || poles === 3) return `${prefix}${poles}${rating}E`;
  return `${prefix}${poles}${rating}`;
}

function buildHagerMcbs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  const table: readonly (readonly [PoleCount, readonly number[]])[] = [
    [1, MCB_1P_CURRENTS],
    [2, MCB_2P_CURRENTS],
    [3, MCB_3P_CURRENTS],
    [4, MCB_4P_CURRENTS],
  ];
  for (const [poles, currents] of table) {
    for (const curve of ['B', 'C', 'D'] as const) {
      const ka = curve === 'D' ? 10 : 6;
      const series = curve === 'D' ? 'NDN' : curve === 'B' ? 'MBN' : 'MCN';
      for (const currentA of currents) {
        if (curve === 'D' && currentA === 2 && poles > 1) continue;
        list.push(hager(hagerMcbId(poles, curve, currentA), series, mcbSpec(poles, curve, currentA, ka)));
      }
    }
  }
  return list;
}

const RCBO_CURRENTS = [6, 10, 16, 20, 25, 32] as const;

function buildHagerRcbos(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // 2P 2M Type A (30mA ADA9xxD, 300mA AFA9xxD) — preserves all legacy IDs
  for (const sensitivityMa of [30, 300] as const) {
    for (const curve of ['B', 'C'] as const) {
      for (const currentA of RCBO_CURRENTS) {
        const rating = currentA + (curve === 'C' ? 50 : 0);
        const prefix = sensitivityMa === 300 ? 'AFA9' : 'ADA9';
        list.push(
          hager(
            `${prefix}${pad2(rating)}D`,
            sensitivityMa === 300 ? 'AFA' : 'ADA',
            rcboSpec(currentA, curve, sensitivityMa, 'A', 2, 2, 6),
          ),
        );
      }
    }
  }
  // 2P 2M Type AC (30mA ADC9xxD)
  for (const curve of ['B', 'C'] as const) {
    for (const currentA of [6, 10, 16, 20, 25, 32] as const) {
      const rating = currentA + (curve === 'C' ? 50 : 0);
      list.push(
        hager(`ADC9${pad2(rating)}D`, 'ADC', rcboSpec(currentA, curve, 30, 'AC', 2, 2, 6)),
      );
    }
  }
  // 4P 4M Type A (30mA ADM4xxC / ADZ3xxD)
  const adm4: readonly [string, 'B' | 'C', number][] = [
    ['ADM410C', 'B', 10],
    ['ADM416C', 'B', 16],
    ['ADM420C', 'B', 20],
    ['ADM425C', 'B', 25],
    ['ADM432C', 'B', 32],
    ['ADM440C', 'B', 40],
    ['ADM460C', 'C', 10],
    ['ADM466C', 'C', 16],
    ['ADM470C', 'C', 20],
    ['ADM475C', 'C', 25],
    ['ADM482C', 'C', 32],
    ['ADM490C', 'C', 40],
  ];
  for (const [id, curve, currentA] of adm4) {
    list.push(hager(id, 'ADM4', rcboSpec(currentA, curve, 30, 'A', 4, 4, 6)));
  }
  return list;
}

function buildHagerFrs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // 1P 40-125A
  for (const currentA of [40, 63, 80, 100, 125] as const) {
    const code = currentA === 100 ? '90' : currentA === 125 ? '99' : String(currentA);
    list.push(hager(`SBN1${code}`, 'SBN', isolatorSpec(1, currentA)));
  }
  // 2P, 3P, 4P 40-125A — preserves all legacy IDs
  for (const poles of [2, 3, 4] as const) {
    for (const currentA of [40, 63, 80, 100, 125] as const) {
      const code = currentA === 100 ? '90' : currentA === 125 ? '99' : String(currentA);
      list.push(hager(`SBN${poles}${code}`, 'SBN', isolatorSpec(poles, currentA)));
    }
  }
  return list;
}

export const HAGER_MODELS: DeviceModel[] = [
  ...buildHagerMcbs(),

  // RCD Type A 30 mA
  hager('CDA225J', 'CDA', rcdSpec(2, 25, 'A', 30)),
  hager('CDA240J', 'CDA', rcdSpec(2, 40, 'A', 30)),
  hager('CDA263J', 'CDA', rcdSpec(2, 63, 'A', 30)),
  hager('CDA425J', 'CDA', rcdSpec(4, 25, 'A', 30)),
  hager('CDA440J', 'CDA', rcdSpec(4, 40, 'A', 30)),
  hager('CDA463J', 'CDA', rcdSpec(4, 63, 'A', 30)),

  // RCD Type AC 30 mA
  hager('CDC225J', 'CDC', rcdSpec(2, 25, 'AC', 30)),
  hager('CDC240J', 'CDC', rcdSpec(2, 40, 'AC', 30)),
  hager('CDC263J', 'CDC', rcdSpec(2, 63, 'AC', 30)),
  hager('CDC425J', 'CDC', rcdSpec(4, 25, 'AC', 30)),
  hager('CDC440J', 'CDC', rcdSpec(4, 40, 'AC', 30)),
  hager('CDC463J', 'CDC', rcdSpec(4, 63, 'AC', 30)),

  // RCD 100 mA Type A & AC
  hager('CEA240J', 'CEA', rcdSpec(2, 40, 'A', 100)),
  hager('CEA440J', 'CEA', rcdSpec(4, 40, 'A', 100)),
  hager('CEA463J', 'CEA', rcdSpec(4, 63, 'A', 100)),
  hager('CEC440J', 'CEC', rcdSpec(4, 40, 'AC', 100)),
  hager('CEC463J', 'CEC', rcdSpec(4, 63, 'AC', 100)),

  // RCD 300 mA Type A
  hager('CF225J', 'CF', rcdSpec(2, 25, 'A', 300)),
  hager('CF240J', 'CF', rcdSpec(2, 40, 'A', 300)),
  hager('CF263J', 'CF', rcdSpec(2, 63, 'A', 300)),
  hager('CF425J', 'CF', rcdSpec(4, 25, 'A', 300)),
  hager('CF440J', 'CF', rcdSpec(4, 40, 'A', 300)),
  hager('CF463J', 'CF', rcdSpec(4, 63, 'A', 300)),

  // RCD Type F & Type B (EV / falowniki / PV)
  hager('CDF240D', 'CDF', rcdSpec(2, 40, 'F', 30)),
  hager('CDF640D', 'CDF', rcdSpec(4, 40, 'F', 30)),
  hager('CDF663D', 'CDF', rcdSpec(4, 63, 'F', 30)),
  hager('CDB440D', 'CDB', rcdSpec(4, 40, 'B', 30)),
  hager('CDB463D', 'CDB', rcdSpec(4, 63, 'B', 30)),
  hager('CFB440D', 'CFB', rcdSpec(4, 40, 'B', 300)),
  hager('CFB463D', 'CFB', rcdSpec(4, 63, 'B', 300)),

  ...buildHagerRcbos(),
  ...buildHagerFrs(),

  // Rozłączniki bezpiecznikowe 10x38 (LSN) i D02 (L7xM)
  hager('LSN501', 'LSN', fuseSwitchSpec(1, '10x38', 32, 1)),
  hager('LSN502', 'LSN', fuseSwitchSpec(2, '10x38', 32, 2)),
  hager('LSN503', 'LSN', fuseSwitchSpec(3, '10x38', 32, 3)),
  hager('LSN504', 'LSN', fuseSwitchSpec(4, '10x38', 32, 4)),
  hager('L71M', 'L7xM', fuseSwitchSpec(1, 'D02', 63, 2)),
  hager('L73M', 'L7xM', fuseSwitchSpec(3, 'D02', 63, 5)),
  hager('L74M', 'L7xM', fuseSwitchSpec(4, 'D02', 63, 6)),

  // Styczniki modułowe ESC / ERC
  hager('ESC125', 'ESC', contactorSpec(25, '1Z', 1, '230V AC')),
  hager('ESC225', 'ESC', contactorSpec(25, '2Z', 1, '230V AC')),
  hager('ESC226', 'ESC', contactorSpec(25, '2R', 1, '230V AC')),
  hager('ESC227', 'ESC', contactorSpec(25, '1Z+1R', 1, '230V AC')),
  hager('ESC425', 'ESC', contactorSpec(25, '4Z', 2, '230V AC')),
  hager('ESC440', 'ESC', contactorSpec(40, '4Z', 3, '230V AC')),
  hager('ESC463', 'ESC', contactorSpec(63, '4Z', 3, '230V AC')),
  hager('ERC125', 'ERC', contactorSpec(25, '1Z', 1, '230V AC')),
  hager('ERC225', 'ERC', contactorSpec(25, '2Z', 1, '230V AC')),
  hager('ERC225S', 'ERC', contactorSpec(25, '2Z', 1, '230V AC')),
  hager('ERC425', 'ERC', contactorSpec(25, '4Z', 2, '230V AC')),
  hager('ERC263', 'ERC', contactorSpec(63, '2Z', 2, '230V AC')),
  hager('ESC225D', 'ESC', contactorSpec(25, '2Z', 1, '24V AC/DC')),
  hager('ESC425D', 'ESC', contactorSpec(25, '4Z', 2, '24V AC/DC')),

  // Kontrolki faz
  hager('SVN122', 'SVN', lampSpec('1')),
  hager('SVN129', 'SVN', lampSpec('3')),

  // Ograniczniki przepięć SPD (T1+T2, T2)
  hager('SPA201', 'SPA', spdSpec(2, 'T1+T2', 2)),
  hager('SPA401', 'SPA', spdSpec(4, 'T1+T2', 4)),
  hager('SPA412', 'SPA', spdSpec(4, 'T1+T2', 4)),
  hager('SPA801', 'SPA', spdSpec(4, 'T1+T2', 8)),
  hager('SPN801', 'SPN', spdSpec(4, 'T1+T2', 4)),
  hager('SPB115', 'SPB', spdSpec(1, 'T2', 1)),
  hager('SPB215', 'SPB', spdSpec(2, 'T2', 2)),
  hager('SPN415', 'SPN', spdSpec(4, 'T2', 4)),
  hager('SPB415', 'SPB', spdSpec(4, 'T2', 4)),

  // Liczniki energii
  hager('EC150', 'EC', meterSpec('1F', 63, 2)),
  hager('EC350', 'EC', meterSpec('3F', 63, 4)),
  hager('ECR140D', 'Agardio', meterSpec('1F', 40, 2)),
  hager('ECR380D', 'Agardio', meterSpec('3F', 80, 4)),

  // Gniazda DIN
  hager('SN216', 'SN', dinSocketSpec('E', 3, 16)),
  hager('SN016', 'SN', dinSocketSpec('F', 3, 16)),

  // Bloki rozdzielcze
  hager('KJ125C', 'KJ', distSpec(undefined, 7, 125)),
  hager('KJ100A', 'KJ', distSpec(4, 4, 100)),
  hager('KJ02E', 'KJ', distSpec(4, 6, 125)),
  hager('KJ160A', 'KJ', distSpec(4, 9, 160)),
  hager('KJ125B', 'KJ', distSpec(4, 10, 125)),
];
