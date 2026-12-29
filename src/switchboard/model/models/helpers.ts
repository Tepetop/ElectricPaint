import type {
  BreakingCapacityKa,
  CoilVoltage,
  ContactorContacts,
  Curve,
  DeviceItem,
  DinSocketType,
  FuseSize,
  MeterPhases,
  PhaseLightVariant,
  PoleCount,
  RcdType,
  SpdClass,
} from '../types';

export type Manufacturer =
  | 'ABB'
  | 'Eaton'
  | 'ETI'
  | 'Hager'
  | 'Legrand'
  | 'PAWBOL'
  | 'Phoenix Contact'
  | 'Schneider Electric';

export type ModelSpecs = Omit<
  DeviceItem,
  'id' | 'row' | 'startModule' | 'label' | 'symbolTag' | 'customColor'
>;

export interface DeviceModel {
  manufacturer: Manufacturer;
  series: string;
  specs: ModelSpecs & { modelId: string };
}

export function makeFactory(manufacturer: Manufacturer) {
  return (modelId: string, series: string, specs: ModelSpecs): DeviceModel => ({
    manufacturer,
    series,
    specs: { modelId, ...specs },
  });
}

export const mcbSpec = (
  poles: PoleCount,
  curve: Curve,
  currentA: number,
  breakingCapacityKa: BreakingCapacityKa = 6,
): ModelSpecs => ({
  kind: 'mcb',
  poles,
  widthModules: poles,
  curve,
  currentA,
  breakingCapacityKa,
});

export const rcdSpec = (
  poles: 2 | 4,
  currentA: number,
  rcdType: RcdType = 'A',
  sensitivityMa: 30 | 100 | 300 = 30,
): ModelSpecs => ({
  kind: 'rcd',
  poles,
  widthModules: poles,
  currentA,
  rcdType,
  sensitivityMa,
});

export const rcboSpec = (
  currentA: number,
  curve: 'B' | 'C' = 'B',
  sensitivityMa: 30 | 100 | 300 = 30,
  rcdType: RcdType = 'A',
  poles: 2 | 4 = 2,
  widthModules: number = poles,
  breakingCapacityKa: BreakingCapacityKa = 6,
): ModelSpecs => ({
  kind: 'rcbo',
  poles,
  widthModules,
  curve,
  currentA,
  rcdType,
  sensitivityMa,
  breakingCapacityKa,
});

export const isolatorSpec = (
  poles: PoleCount,
  currentA: number,
  widthModules: number = poles,
): ModelSpecs => ({
  kind: 'switch',
  poles,
  widthModules,
  currentA,
});

export const fuseSwitchSpec = (
  poles: PoleCount,
  fuseSize: FuseSize,
  currentA: number,
  widthModules: number = poles,
): ModelSpecs => ({
  kind: 'fuse_switch',
  poles,
  widthModules,
  fuseSize,
  currentA,
});

export const contactorSpec = (
  currentA: number,
  contactConfig: ContactorContacts,
  widthModules: number,
  coilVoltage: CoilVoltage = '230V AC',
): ModelSpecs => ({
  kind: 'contactor',
  widthModules,
  currentA,
  contactConfig,
  coilVoltage,
});

export const lampSpec = (phaseLightVariant: PhaseLightVariant): ModelSpecs => ({
  kind: 'phase_light',
  widthModules: 1,
  phaseLightVariant,
});

export const spdSpec = (
  poles: PoleCount,
  spdClass: SpdClass = 'T2',
  widthModules: number = poles,
): ModelSpecs => ({
  kind: 'spd',
  poles,
  widthModules,
  spdClass,
});

export const meterSpec = (
  meterPhases: MeterPhases,
  currentA: number,
  widthModules: number,
): ModelSpecs => ({
  kind: 'energy_meter',
  widthModules,
  meterPhases,
  currentA,
});

export const dinSocketSpec = (
  socketType: DinSocketType,
  widthModules = 3,
  currentA = 16,
): ModelSpecs => ({
  kind: 'din_socket',
  widthModules,
  socketType,
  currentA,
});

export const distSpec = (
  poles: 1 | 4 | undefined,
  widthModules: number,
  currentA: number,
): ModelSpecs =>
  poles
    ? { kind: 'dist_block', poles, widthModules, currentA }
    : { kind: 'dist_block', widthModules, currentA };

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
