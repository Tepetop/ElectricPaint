import type { DeviceItem } from './types';

type Specs = Omit<DeviceItem, 'id' | 'row' | 'startModule' | 'label' | 'symbolTag' | 'customColor'>;

export interface DeviceModel {
  manufacturer: 'Hager' | 'Schneider Electric';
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

const mcb = (poles: 1 | 3, curve: 'B' | 'C', currentA: number): Specs =>
  ({ kind: 'mcb', poles, widthModules: poles, curve, currentA });
const rcd = (poles: 2 | 4, currentA: number, rcdType: 'A' | 'AC' = 'A'): Specs =>
  ({ kind: 'rcd', poles, widthModules: poles, currentA, rcdType, sensitivityMa: 30 });
const rcbo = (currentA: number): Specs =>
  ({ kind: 'rcbo', poles: 2, widthModules: 2, curve: 'B', currentA, rcdType: 'A', sensitivityMa: 30 });
const isolator = (poles: 2 | 4, currentA: number): Specs =>
  ({ kind: 'switch', poles, widthModules: poles, currentA });
const lamp = (phaseLightVariant: '1' | '3'): Specs =>
  ({ kind: 'phase_light', widthModules: 1, phaseLightVariant });
const spd = (poles: 2 | 4): Specs =>
  ({ kind: 'spd', poles, widthModules: poles, spdClass: 'T2' });

export const MODELS: DeviceModel[] = [
  hager('MBN110E', mcb(1, 'B', 10)),
  hager('MBN116E', mcb(1, 'B', 16)),
  hager('MCN116E', mcb(1, 'C', 16)),
  hager('MBN316E', mcb(3, 'B', 16)),
  hager('MCN316E', mcb(3, 'C', 16)),
  hager('CDA240J', rcd(2, 40)),
  hager('CDC240J', rcd(2, 40, 'AC')),
  hager('CDA263J', rcd(2, 63)),
  hager('CDA440J', rcd(4, 40)),
  hager('ADA910D', rcbo(10)),
  hager('ADA916D', rcbo(16)),
  hager('SBN240', isolator(2, 40)),
  hager('SBN263', isolator(2, 63)),
  hager('SBN463', isolator(4, 63)),
  hager('SVN122', lamp('1')),
  hager('SVN129', lamp('3')),
  hager('SPB215', spd(2)),
  hager('SPN415', spd(4)),
  hager('KJ125C', { kind: 'dist_block', widthModules: 7, currentA: 125 }),
  schneider('A9F03110', 'iC60N', mcb(1, 'B', 10)),
  schneider('A9F03116', 'iC60N', mcb(1, 'B', 16)),
  schneider('A9F04116', 'iC60N', mcb(1, 'C', 16)),
  schneider('A9F03316', 'iC60N', mcb(3, 'B', 16)),
  schneider('A9Z21240', 'iID', rcd(2, 40)),
  schneider('A9Z21263', 'iID', rcd(2, 63)),
  schneider('A9Z21440', 'iID', rcd(4, 40)),
  schneider('A9D07610', 'iDPN H Vigi', rcbo(10)),
  schneider('A9D07616', 'iDPN H Vigi', rcbo(16)),
  schneider('A9S65240', 'iSW', isolator(2, 40)),
  schneider('A9S65263', 'iSW', isolator(2, 63)),
  schneider('A9S65440', 'iSW', isolator(4, 40)),
  schneider('A9S65463', 'iSW', isolator(4, 63)),
  schneider('A9E18320', 'iIL', lamp('1')),
  schneider('A9E18327', 'iIL', lamp('3')),
  schneider('A9L40501', 'iPRD40r', spd(2)),
  schneider('A9L40601', 'iPRD40r', spd(4)),
  schneider('LVS04045', 'Distribloc', { kind: 'dist_block', widthModules: 6, currentA: 125 }),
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
