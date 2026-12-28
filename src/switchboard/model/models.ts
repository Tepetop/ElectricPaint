import type { Curve, DeviceItem } from './types';

type Specs = Omit<DeviceItem, 'id' | 'row' | 'startModule' | 'label' | 'symbolTag' | 'customColor'>;

export interface DeviceModel {
  manufacturer: 'Hager' | 'Schneider Electric' | 'PAWBOL' | 'Phoenix Contact';
  series: string;
  specs: Specs & { modelId: string };
}

// Use the manufacturer's reference as the stable key in project files.
function hager(modelId: string, specs: Specs): DeviceModel {
  return { manufacturer: 'Hager', series: '', specs: { modelId, ...specs } };
}

function schneider(modelId: string, series: string, specs: Specs): DeviceModel {
  return { manufacturer: 'Schneider Electric', series, specs: { modelId, ...specs } };
}

function pawbol(modelId: string, series: string, specs: Specs): DeviceModel {
  return { manufacturer: 'PAWBOL', series, specs: { modelId, ...specs } };
}

function phoenix(modelId: string, series: string, specs: Specs): DeviceModel {
  return { manufacturer: 'Phoenix Contact', series, specs: { modelId, ...specs } };
}

const mcb = (poles: 1 | 3, curve: Curve, currentA: number): Specs =>
  ({ kind: 'mcb', poles, widthModules: poles, curve, currentA });
const rcd = (
  poles: 2 | 4,
  currentA: number,
  rcdType: 'A' | 'AC' = 'A',
  sensitivityMa: 30 | 300 = 30,
): Specs =>
  ({ kind: 'rcd', poles, widthModules: poles, currentA, rcdType, sensitivityMa });
const rcbo = (
  currentA: number,
  curve: 'B' | 'C' = 'B',
  sensitivityMa: 30 | 300 = 30,
): Specs =>
  ({ kind: 'rcbo', poles: 2, widthModules: 2, curve, currentA, rcdType: 'A', sensitivityMa });
const isolator = (poles: 2 | 3 | 4, currentA: number): Specs =>
  ({ kind: 'switch', poles, widthModules: poles, currentA });
const lamp = (phaseLightVariant: '1' | '3'): Specs =>
  ({ kind: 'phase_light', widthModules: 1, phaseLightVariant });
const spd = (poles: 2 | 4): Specs =>
  ({ kind: 'spd', poles, widthModules: poles, spdClass: 'T2' });
const dist = (poles: 1 | 4, widthModules: number, currentA: number): Specs =>
  ({ kind: 'dist_block', poles, widthModules, currentA });

const PAWBOL_COLORS = [
  { suffix: 'N', series: 'N' },
  { suffix: 'SZ', series: 'L' },
  { suffix: 'Ż-Z', series: 'PE' },
] as const;

function pawbolFamily(base: string, widthModules: number, currentA: number): DeviceModel[] {
  return PAWBOL_COLORS.map(({ suffix, series }) =>
    pawbol(`${base}/${suffix}`, series, dist(1, widthModules, currentA)));
}

const MCB_1P_CURRENTS = [2, 6, 10, 16, 20, 25] as const;
const MCB_3P_CURRENTS = [16, 20, 32, 40, 63] as const;
const MCB_CURVES: Curve[] = ['B', 'C', 'D'];

function mcbRating(currentA: number) {
  return String(currentA).padStart(2, '0');
}

function hagerMcbId(poles: 1 | 3, curve: Curve, currentA: number) {
  const rating = mcbRating(currentA);
  if (curve === 'D') return `NDN${poles}${rating}`;
  return `${curve === 'B' ? 'MBN' : 'MCN'}${poles}${rating}E`;
}

function schneiderMcbId(poles: 1 | 3, curve: Curve, currentA: number) {
  const curveCode = curve === 'B' ? '3' : curve === 'C' ? '4' : '5';
  return `A9F0${curveCode}${poles}${mcbRating(currentA)}`;
}

function mcbModels(
  make: (modelId: string, specs: Specs) => DeviceModel,
  idFor: (poles: 1 | 3, curve: Curve, currentA: number) => string,
): DeviceModel[] {
  const models: DeviceModel[] = [];
  for (const poles of [1, 3] as const) {
    const currents = poles === 1 ? MCB_1P_CURRENTS : MCB_3P_CURRENTS;
    for (const curve of MCB_CURVES) {
      for (const currentA of currents) {
        models.push(make(idFor(poles, curve, currentA), mcb(poles, curve, currentA)));
      }
    }
  }
  return models;
}

const RCBO_CURRENTS_CATALOG = [6, 10, 16, 20, 25, 32] as const;
const RCBO_CURVES = ['B', 'C'] as const;
const FR_POLES = [2, 3, 4] as const;
const FR_HAGER_CURRENTS = [40, 63, 80, 100, 125] as const;
const FR_SCHNEIDER_CURRENTS = [40, 63, 100, 125] as const;

function hagerRcboId(curve: 'B' | 'C', currentA: number, sensitivityMa: 30 | 300) {
  const rating = currentA + (curve === 'C' ? 50 : 0);
  return `${sensitivityMa === 300 ? 'AFA9' : 'ADA9'}${String(rating).padStart(2, '0')}D`;
}

function schneiderRcboId(curve: 'B' | 'C', currentA: number, sensitivityMa: 30 | 300) {
  // iDPN H Vigi has no B-curve 300 mA references.
  if (sensitivityMa === 300) return curve === 'C' ? `A9D476${mcbRating(currentA)}` : null;
  return `${curve === 'B' ? 'A9D076' : 'A9D376'}${mcbRating(currentA)}`;
}

function rcboModels(
  make: (modelId: string, specs: Specs) => DeviceModel,
  idFor: (curve: 'B' | 'C', currentA: number, sensitivityMa: 30 | 300) => string | null,
): DeviceModel[] {
  const models: DeviceModel[] = [];
  for (const sensitivityMa of [30, 300] as const) {
    for (const curve of RCBO_CURVES) {
      for (const currentA of RCBO_CURRENTS_CATALOG) {
        const modelId = idFor(curve, currentA, sensitivityMa);
        if (modelId) models.push(make(modelId, rcbo(currentA, curve, sensitivityMa)));
      }
    }
  }
  return models;
}

function hagerFrId(poles: 2 | 3 | 4, currentA: number) {
  const code = currentA === 100 ? '90' : currentA === 125 ? '99' : String(currentA);
  return `SBN${poles}${code}`;
}

function schneiderFrId(poles: 2 | 3 | 4, currentA: number) {
  const code = currentA === 100 ? '91' : currentA === 125 ? '92' : String(currentA);
  return `A9S65${poles}${code}`;
}

function frModels(
  make: (modelId: string, specs: Specs) => DeviceModel,
  idFor: (poles: 2 | 3 | 4, currentA: number) => string,
  currents: readonly number[],
): DeviceModel[] {
  const models: DeviceModel[] = [];
  for (const poles of FR_POLES) {
    for (const currentA of currents) {
      models.push(make(idFor(poles, currentA), isolator(poles, currentA)));
    }
  }
  return models;
}

export const MODELS: DeviceModel[] = [
  ...mcbModels(hager, hagerMcbId),
  hager('CDA225J', rcd(2, 25)),
  hager('CDA240J', rcd(2, 40)),
  hager('CDC240J', rcd(2, 40, 'AC')),
  hager('CDA263J', rcd(2, 63)),
  hager('CDA425J', rcd(4, 25)),
  hager('CDA440J', rcd(4, 40)),
  hager('CF225J', rcd(2, 25, 'A', 300)),
  hager('CF240J', rcd(2, 40, 'A', 300)),
  hager('CF263J', rcd(2, 63, 'A', 300)),
  hager('CF425J', rcd(4, 25, 'A', 300)),
  hager('CF440J', rcd(4, 40, 'A', 300)),
  ...rcboModels(hager, hagerRcboId),
  ...frModels(hager, hagerFrId, FR_HAGER_CURRENTS),
  hager('SVN122', lamp('1')),
  hager('SVN129', lamp('3')),
  hager('SPB215', spd(2)),
  hager('SPN415', spd(4)),
  hager('KJ125C', { kind: 'dist_block', widthModules: 7, currentA: 125 }),
  hager('KJ100A', dist(4, 4, 100)),
  hager('KJ02E', dist(4, 6, 125)),
  hager('KJ160A', dist(4, 9, 160)),
  hager('KJ125B', dist(4, 10, 125)),
  ...mcbModels((modelId, specs) => schneider(modelId, 'iC60N', specs), schneiderMcbId),
  schneider('A9Z21225', 'iID', rcd(2, 25)),
  schneider('A9Z21240', 'iID', rcd(2, 40)),
  schneider('A9Z21263', 'iID', rcd(2, 63)),
  schneider('A9Z21425', 'iID', rcd(4, 25)),
  schneider('A9Z21440', 'iID', rcd(4, 40)),
  schneider('A9Z21491', 'iID', rcd(4, 100)),
  schneider('A9Z24225', 'iID', rcd(2, 25, 'A', 300)),
  schneider('A9Z24240', 'iID', rcd(2, 40, 'A', 300)),
  schneider('A9Z24263', 'iID', rcd(2, 63, 'A', 300)),
  schneider('A9Z24425', 'iID', rcd(4, 25, 'A', 300)),
  schneider('A9Z24440', 'iID', rcd(4, 40, 'A', 300)),
  schneider('A9Z24491', 'iID', rcd(4, 100, 'A', 300)),
  ...rcboModels((modelId, specs) => schneider(modelId, 'iDPN H Vigi', specs), schneiderRcboId),
  ...frModels((modelId, specs) => schneider(modelId, 'iSW', specs), schneiderFrId, FR_SCHNEIDER_CURRENTS),
  schneider('A9E18320', 'iIL', lamp('1')),
  schneider('A9E18327', 'iIL', lamp('3')),
  schneider('A9L40501', 'iPRD40r', spd(2)),
  schneider('A9L40601', 'iPRD40r', spd(4)),
  schneider('LVS04045', 'Distribloc', { kind: 'dist_block', widthModules: 6, currentA: 125 }),
  schneider('LVS04040', 'Distribloc', dist(4, 4, 63)),
  schneider('LVS04041', 'Distribloc', dist(4, 4, 63)),
  ...pawbolFamily('E.4150', 2, 160),
  ...pawbolFamily('E.4090', 5, 160),
  ...pawbolFamily('E.4094', 4, 160),
  ...pawbolFamily('E.4095', 4, 100),
  pawbol('E.4096/80', 'SPLIT', dist(1, 4, 80)),
  pawbol('E.4096/125', 'SPLIT', dist(1, 5, 125)),
  pawbol('E.4096/160', 'SPLIT', dist(1, 5, 160)),
  phoenix('PTFIX 10/6X4-NS35A BU', 'PTFIX', dist(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35A GY', 'PTFIX', dist(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35A GN', 'PTFIX', dist(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35 BU', 'PTFIX', dist(1, 2, 32)),
  phoenix('PTFIX 10/6X4-NS35 GY', 'PTFIX', dist(1, 2, 32)),
  phoenix('PTFIX 10/12X4-NS35A BU', 'PTFIX', dist(1, 3, 32)),
  phoenix('PTFIX 6/18X2,5-NS35 BU', 'PTFIX', dist(1, 2, 24)),
  phoenix('PTFIX 6/18X2,5-NS35 GY', 'PTFIX', dist(1, 2, 24)),
  phoenix('TB-EE-DB 80/3+4', 'TB-EE-DB', dist(1, 2, 80)),
  phoenix('TB-EE-DB 125/2+6', 'TB-EE-DB', dist(1, 2, 125)),
  phoenix('TB-EE-DB 160/2+6', 'TB-EE-DB', dist(1, 2, 160)),
];

export function findModel(modelId?: string) {
  return modelId ? MODELS.find(m => m.specs.modelId === modelId) : undefined;
}

// Keep a manually edited or older project usable without mislabelling its components.
export function checkModel(device: DeviceItem): DeviceItem {
  if (device.modelId === undefined) return device;
  const model = findModel(device.modelId);
  if (model && Object.entries(model.specs).every(([key, value]) => device[key as keyof Specs] === value)) {
    return device;
  }
  return { ...device, modelId: undefined };
}
