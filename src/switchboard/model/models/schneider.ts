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

const schneider = makeFactory('Schneider Electric');

const MCB_1P_CURRENTS = [2, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_2P_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_3P_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
const MCB_4P_CURRENTS = [10, 13, 16, 20, 25, 32, 40, 50, 63] as const;

function schneiderMcbId(poles: PoleCount, curve: Curve, currentA: number): string {
  const curveCode = curve === 'B' ? '3' : curve === 'C' ? '4' : '5';
  return `A9F0${curveCode}${poles}${pad2(currentA)}`;
}

function buildSchneiderMcbs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  const table: readonly (readonly [PoleCount, readonly number[]])[] = [
    [1, MCB_1P_CURRENTS],
    [2, MCB_2P_CURRENTS],
    [3, MCB_3P_CURRENTS],
    [4, MCB_4P_CURRENTS],
  ];
  for (const [poles, currents] of table) {
    for (const curve of ['B', 'C', 'D'] as const) {
      for (const currentA of currents) {
        list.push(
          schneider(schneiderMcbId(poles, curve, currentA), 'iC60N', mcbSpec(poles, curve, currentA, 6)),
        );
      }
    }
  }
  return list;
}

const RCBO_CURRENTS = [6, 10, 16, 20, 25, 32] as const;

function buildSchneiderRcbos(): DeviceModel[] {
  const list: DeviceModel[] = [];
  // iDPN H Vigi 2P 2M Type A (30mA B/C, 300mA C) — preserves all legacy IDs
  for (const sensitivityMa of [30, 300] as const) {
    for (const curve of ['B', 'C'] as const) {
      if (sensitivityMa === 300 && curve === 'B') continue;
      for (const currentA of RCBO_CURRENTS) {
        const prefix =
          sensitivityMa === 300 ? 'A9D476' : curve === 'B' ? 'A9D076' : 'A9D376';
        list.push(
          schneider(
            `${prefix}${pad2(currentA)}`,
            'iDPN H Vigi',
            rcboSpec(currentA, curve, sensitivityMa, 'A', 2, 2, 10),
          ),
        );
      }
    }
  }
  // iDPN N Vigi 2P 2M Type AC (30mA C) & Type A (30mA B)
  for (const currentA of [6, 10, 16, 20, 25, 32] as const) {
    list.push(
      schneider(`A9D316${pad2(currentA)}`, 'iDPN N Vigi', rcboSpec(currentA, 'C', 30, 'AC', 2, 2, 6)),
    );
    list.push(
      schneider(`A9D566${pad2(currentA)}`, 'iDPN N Vigi', rcboSpec(currentA, 'B', 30, 'A', 2, 2, 6)),
    );
  }
  // Acti9 iC60H RCBO 1P+N 1M compact (A9D318xx B / A9D118xx C)
  for (const currentA of [6, 10, 16, 20, 25, 32] as const) {
    list.push(
      schneider(`A9D318${pad2(currentA)}`, 'iC60 RCBO 1M', rcboSpec(currentA, 'B', 30, 'A', 2, 1, 10)),
    );
    list.push(
      schneider(`A9D118${pad2(currentA)}`, 'iC60 RCBO 1M', rcboSpec(currentA, 'C', 30, 'A', 2, 1, 10)),
    );
  }
  // Acti9 iC60 RCBO 4P (3P+N) 4M Type A 30mA
  for (const currentA of [10, 16, 20, 25, 32, 40] as const) {
    list.push(
      schneider(`A9D874${pad2(currentA)}`, 'iC60 RCBO 4P', rcboSpec(currentA, 'B', 30, 'A', 4, 4, 10)),
    );
    list.push(
      schneider(`A9D974${pad2(currentA)}`, 'iC60 RCBO 4P', rcboSpec(currentA, 'C', 30, 'A', 4, 4, 10)),
    );
  }
  return list;
}

function buildSchneiderFrs(): DeviceModel[] {
  const list: DeviceModel[] = [];
  for (const poles of [1, 2, 3, 4] as const) {
    for (const currentA of [40, 63, 100, 125] as const) {
      const code = currentA === 100 ? '91' : currentA === 125 ? '92' : String(currentA);
      list.push(schneider(`A9S65${poles}${code}`, 'iSW', isolatorSpec(poles, currentA)));
    }
  }
  return list;
}

export const SCHNEIDER_MODELS: DeviceModel[] = [
  ...buildSchneiderMcbs(),

  // RCD Acti9 iID Type A 30 mA
  schneider('A9Z21225', 'iID', rcdSpec(2, 25, 'A', 30)),
  schneider('A9Z21240', 'iID', rcdSpec(2, 40, 'A', 30)),
  schneider('A9Z21263', 'iID', rcdSpec(2, 63, 'A', 30)),
  schneider('A9Z21425', 'iID', rcdSpec(4, 25, 'A', 30)),
  schneider('A9Z21440', 'iID', rcdSpec(4, 40, 'A', 30)),
  schneider('A9Z21463', 'iID', rcdSpec(4, 63, 'A', 30)),
  schneider('A9Z21491', 'iID', rcdSpec(4, 100, 'A', 30)),

  // RCD Acti9 iID Type AC 30 mA
  schneider('A9Z11225', 'iID', rcdSpec(2, 25, 'AC', 30)),
  schneider('A9Z11240', 'iID', rcdSpec(2, 40, 'AC', 30)),
  schneider('A9Z11263', 'iID', rcdSpec(2, 63, 'AC', 30)),
  schneider('A9Z11425', 'iID', rcdSpec(4, 25, 'AC', 30)),
  schneider('A9Z11440', 'iID', rcdSpec(4, 40, 'AC', 30)),
  schneider('A9Z11463', 'iID', rcdSpec(4, 63, 'AC', 30)),

  // RCD Acti9 iID 100 mA Type AC & A
  schneider('A9Z12240', 'iID', rcdSpec(2, 40, 'AC', 100)),
  schneider('A9Z12440', 'iID', rcdSpec(4, 40, 'AC', 100)),
  schneider('A9Z12463', 'iID', rcdSpec(4, 63, 'AC', 100)),
  schneider('A9Z12491', 'iID', rcdSpec(4, 100, 'AC', 100)),
  schneider('A9Z22240', 'iID', rcdSpec(2, 40, 'A', 100)),
  schneider('A9Z22440', 'iID', rcdSpec(4, 40, 'A', 100)),
  schneider('A9Z22463', 'iID', rcdSpec(4, 63, 'A', 100)),

  // RCD Acti9 iID 300 mA Type A
  schneider('A9Z24225', 'iID', rcdSpec(2, 25, 'A', 300)),
  schneider('A9Z24240', 'iID', rcdSpec(2, 40, 'A', 300)),
  schneider('A9Z24263', 'iID', rcdSpec(2, 63, 'A', 300)),
  schneider('A9Z24425', 'iID', rcdSpec(4, 25, 'A', 300)),
  schneider('A9Z24440', 'iID', rcdSpec(4, 40, 'A', 300)),
  schneider('A9Z24463', 'iID', rcdSpec(4, 63, 'A', 300)),
  schneider('A9Z24491', 'iID', rcdSpec(4, 100, 'A', 300)),

  // RCD Acti9 iID Type B-EV & B-SI
  schneider('A9Z51240', 'iID B-EV', rcdSpec(2, 40, 'B', 30)),
  schneider('A9Z51440', 'iID B-EV', rcdSpec(4, 40, 'B', 30)),
  schneider('A9Z61440', 'iID B-SI', rcdSpec(4, 40, 'B', 30)),
  schneider('A9Z61463', 'iID B-SI', rcdSpec(4, 63, 'B', 30)),
  schneider('A9Z64440', 'iID B-SI', rcdSpec(4, 40, 'B', 300)),
  schneider('A9Z64463', 'iID B-SI', rcdSpec(4, 63, 'B', 300)),

  ...buildSchneiderRcbos(),
  ...buildSchneiderFrs(),

  // Rozłączniki bezpiecznikowe Acti9 STI 10x38
  schneider('A9N15636', 'STI', fuseSwitchSpec(1, '10x38', 25, 1)),
  schneider('A9N15646', 'STI', fuseSwitchSpec(2, '10x38', 25, 2)),
  schneider('A9N15656', 'STI', fuseSwitchSpec(3, '10x38', 25, 3)),
  schneider('A9N15658', 'STI', fuseSwitchSpec(4, '10x38', 25, 4)),

  // Styczniki modułowe Acti9 iCT
  schneider('A9C20732', 'iCT', contactorSpec(25, '2Z', 1, '230V AC')),
  schneider('A9C20731', 'iCT', contactorSpec(25, '1Z', 1, '230V AC')),
  schneider('A9C20834', 'iCT', contactorSpec(25, '4Z', 2, '230V AC')),
  schneider('A9C20838', 'iCT', contactorSpec(25, '2Z+2R', 2, '230V AC')),
  schneider('A9C20842', 'iCT', contactorSpec(40, '2Z', 2, '230V AC')),
  schneider('A9C20844', 'iCT', contactorSpec(40, '4Z', 3, '230V AC')),
  schneider('A9C20864', 'iCT', contactorSpec(63, '4Z', 3, '230V AC')),
  schneider('A9C22722', 'iCT', contactorSpec(25, '2Z', 1, '24V AC/DC')),
  schneider('A9C22834', 'iCT', contactorSpec(25, '4Z', 2, '24V AC/DC')),

  // Kontrolki faz Acti9 iIL
  schneider('A9E18320', 'iIL', lampSpec('1')),
  schneider('A9E18327', 'iIL', lampSpec('3')),

  // Ograniczniki przepięć SPD Acti9 (T1+T2, T2, T3)
  schneider('A9L16632', 'iPRF1 12.5r', spdSpec(2, 'T1+T2', 2)),
  schneider('A9L16634', 'iPRF1 12.5r', spdSpec(4, 'T1+T2', 4)),
  schneider('A9L40501', 'iPRD40r', spdSpec(2, 'T2', 2)),
  schneider('A9L40601', 'iPRD40r', spdSpec(4, 'T2', 4)),
  schneider('A9L40600', 'iPRD40', spdSpec(4, 'T2', 4)),
  schneider('A9L16292', 'iQuick PRD40r', spdSpec(2, 'T2', 4)),
  schneider('A9L16294', 'iQuick PRD40r', spdSpec(4, 'T2', 7)),
  schneider('A9L16295', 'iQuick PRD20r', spdSpec(2, 'T2', 4)),
  schneider('A9L08500', 'iPRD8-T23', spdSpec(2, 'T3', 2)),

  // Liczniki energii PowerLogic iEM
  schneider('A9MEM2000', 'iEM2000', meterSpec('1F', 40, 1)),
  schneider('A9MEM2050', 'iEM2050', meterSpec('1F', 45, 2)),
  schneider('A9MEM3100', 'iEM3100', meterSpec('3F', 63, 5)),
  schneider('A9MEM3150', 'iEM3150', meterSpec('3F', 63, 5)),

  // Gniazda DIN Acti9 iPC
  schneider('A9A15306', 'iPC-F', dinSocketSpec('E', 3, 16)),
  schneider('A9A15310', 'iPC-DE', dinSocketSpec('F', 3, 16)),

  // Bloki rozdzielcze Distribloc
  schneider('LVS04045', 'Distribloc', distSpec(undefined, 6, 125)),
  schneider('LVS04040', 'Distribloc', distSpec(4, 4, 63)),
  schneider('LVS04041', 'Distribloc', distSpec(4, 4, 63)),
];
