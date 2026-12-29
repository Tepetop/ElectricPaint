import { findModel } from './models';
import type {
  BoardProject,
  BreakingCapacityKa,
  CoilVoltage,
  ContactorContacts,
  Curve,
  DeviceItem,
  DeviceKind,
  DinSocketType,
  FuseSize,
  MeterPhases,
  PhaseLightVariant,
  PoleCount,
  RcdType,
  SpdClass,
  SupplySystem,
} from './types';

export interface KindMeta {
  kind: DeviceKind;
  label: string;
  shortLabel: string;
  accent: string;
}

export const KIND_META: KindMeta[] = [
  { kind: 'mcb', label: 'Wyłącznik nadprądowy', shortLabel: 'MCB', accent: '#22c55e' },
  { kind: 'rcd', label: 'Wyłącznik różnicowoprądowy', shortLabel: 'RCD', accent: '#3b82f6' },
  { kind: 'rcbo', label: 'RCBO', shortLabel: 'RCBO', accent: '#06b6d4' },
  { kind: 'switch', label: 'Rozłącznik izolacyjny', shortLabel: 'FR', accent: '#f97316' },
  { kind: 'fuse_switch', label: 'Rozłącznik bezpiecznikowy', shortLabel: 'RB', accent: '#ea580c' },
  { kind: 'contactor', label: 'Stycznik modułowy', shortLabel: 'KM', accent: '#14b8a6' },
  { kind: 'phase_light', label: 'Kontrolka faz', shortLabel: 'LED', accent: '#eab308' },
  { kind: 'spd', label: 'Ogranicznik przepięć', shortLabel: 'SPD', accent: '#a855f7' },
  { kind: 'energy_meter', label: 'Licznik energii', shortLabel: 'kWh', accent: '#0ea5e9' },
  { kind: 'din_socket', label: 'Gniazdo DIN', shortLabel: 'GN', accent: '#84cc16' },
  { kind: 'dist_block', label: 'Blok rozdzielczy', shortLabel: 'Blok', accent: '#64748b' },
  { kind: 'blank', label: 'Zaślepka', shortLabel: 'Blank', accent: '#475569' },
  { kind: 'custom', label: 'Aparat własny', shortLabel: 'Custom', accent: '#ec4899' },
];

export const MCB_CURRENTS = [2, 4, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
export const RCD_CURRENTS = [16, 25, 40, 63, 80, 100] as const;
export const RCBO_CURRENTS = [6, 10, 13, 16, 20, 25, 32, 40] as const;
export const SWITCH_CURRENTS = [16, 20, 25, 32, 40, 63, 80, 100, 125] as const;
export const FUSE_SWITCH_CURRENTS = [16, 25, 32, 50, 63] as const;
export const CONTACTOR_CURRENTS = [16, 20, 25, 40, 63] as const;
export const METER_CURRENTS = [25, 32, 40, 45, 63, 65, 80, 100] as const;
export const DIST_CURRENTS = [24, 32, 63, 80, 100, 125, 160, 250] as const;
export const CURVES: Curve[] = ['B', 'C', 'D'];
export const BREAKING_CAPACITIES: BreakingCapacityKa[] = [6, 10];
export const RCD_TYPES: RcdType[] = ['AC', 'A', 'F', 'B'];
export const SPD_CLASSES: SpdClass[] = ['T1+T2', 'T2', 'T3'];
export const SENSITIVITIES = [30, 100, 300] as const;
export const CONTACTOR_CONTACTS: ContactorContacts[] = ['1Z', '2Z', '1Z+1R', '2R', '4Z', '2Z+2R', '3Z+1R', '4R'];
export const COIL_VOLTAGES: CoilVoltage[] = ['230V AC', '24V AC/DC'];
export const FUSE_SIZES: FuseSize[] = ['10x38', 'D01', 'D02', '14x51'];
export const METER_PHASES: MeterPhases[] = ['1F', '3F'];
export const DIN_SOCKET_TYPES: DinSocketType[] = ['E', 'F'];

export function kindMeta(kind: DeviceKind): KindMeta {
  return KIND_META.find((k) => k.kind === kind)!;
}

export function defaultPoles(kind: DeviceKind, supply: SupplySystem): PoleCount | undefined {
  switch (kind) {
    case 'mcb':
    case 'fuse_switch':
      return supply === '1F' ? 1 : 3;
    case 'rcd':
    case 'rcbo':
      return supply === '1F' ? 2 : 4;
    case 'switch':
      return supply === '1F' ? 2 : 4;
    case 'spd':
      return supply === '1F' ? 2 : 4;
    default:
      return undefined;
  }
}

export function defaultWidth(kind: DeviceKind, supply: SupplySystem, poles?: PoleCount): number {
  const p = poles ?? defaultPoles(kind, supply);
  switch (kind) {
    case 'mcb':
    case 'switch':
    case 'rcd':
    case 'fuse_switch':
      return p ?? 1;
    case 'rcbo':
      if (p === 4) return 4;
      return 2; // standard 2M for 2P; 1M compact available via inspector
    case 'spd':
      return p ?? 2;
    case 'contactor':
      return supply === '3F' ? 2 : 1;
    case 'energy_meter':
      return supply === '3F' ? 4 : 2;
    case 'din_socket':
      return 3;
    case 'phase_light':
      return 1;
    case 'dist_block':
      return 4;
    case 'blank':
      return 1;
    case 'custom':
      return 1;
  }
}

export function createDevice(
  kind: DeviceKind,
  supply: SupplySystem,
  row: number,
  startModule: number,
  id: string,
  modelId?: string,
): DeviceItem {
  const poles = defaultPoles(kind, supply);
  const widthModules = defaultWidth(kind, supply, poles);
  const base: DeviceItem = {
    id,
    kind,
    row,
    startModule,
    widthModules,
    label: '',
  };

  const model = findModel(modelId);
  if (model?.specs.kind === kind) return { ...base, ...model.specs };

  switch (kind) {
    case 'mcb':
      return { ...base, poles, curve: 'B', currentA: 16, breakingCapacityKa: 6 };
    case 'rcd':
      return { ...base, poles, currentA: 40, sensitivityMa: 30, rcdType: 'A' };
    case 'rcbo':
      return { ...base, poles, curve: 'B', currentA: 16, sensitivityMa: 30, rcdType: 'A', breakingCapacityKa: 6 };
    case 'switch':
      return { ...base, poles, currentA: 63 };
    case 'fuse_switch':
      return { ...base, poles, fuseSize: '10x38', currentA: 32 };
    case 'contactor':
      return {
        ...base,
        currentA: 25,
        contactConfig: supply === '3F' ? '4Z' : '2Z',
        coilVoltage: '230V AC',
      };
    case 'phase_light':
      return { ...base, phaseLightVariant: supply === '3F' ? '3' : '1' };
    case 'spd':
      return { ...base, poles, spdClass: 'T2' };
    case 'energy_meter':
      return { ...base, meterPhases: supply, currentA: supply === '3F' ? 63 : 40 };
    case 'din_socket':
      return { ...base, socketType: 'E', currentA: 16 };
    case 'dist_block':
      return { ...base, currentA: 100 };
    case 'blank':
      return base;
    case 'custom':
      return { ...base, customColor: '#ec4899', symbolTag: '' };
  }
}

export function deviceParamSummary(d: Omit<DeviceItem, 'id' | 'row' | 'startModule' | 'label'>): string {
  const meta = kindMeta(d.kind);
  switch (d.kind) {
    case 'mcb':
      return `${meta.shortLabel} ${d.curve ?? ''}${d.currentA ?? ''} ${d.poles ?? ''}P${d.breakingCapacityKa ? ` ${d.breakingCapacityKa}kA` : ''}`.trim();
    case 'rcd':
      return `${meta.shortLabel} ${d.poles ?? ''}P ${d.currentA ?? ''}A ${d.sensitivityMa ?? ''}mA typ ${d.rcdType ?? ''}`.trim();
    case 'rcbo':
      return `${meta.shortLabel} ${d.curve ?? ''}${d.currentA ?? ''} ${d.poles ?? ''}P ${d.sensitivityMa ?? ''}mA typ ${d.rcdType ?? ''}${d.breakingCapacityKa ? ` ${d.breakingCapacityKa}kA` : ''}`.trim();
    case 'switch':
      return `${meta.shortLabel} ${d.poles ?? ''}P ${d.currentA ?? ''}A`.trim();
    case 'fuse_switch':
      return `${meta.shortLabel} ${d.poles ?? ''}P ${d.fuseSize ?? ''} ${d.currentA ? `${d.currentA}A` : ''}`.trim();
    case 'contactor':
      return `${meta.shortLabel} ${d.currentA ?? ''}A ${d.contactConfig ?? ''} ${d.coilVoltage ?? ''}`.trim();
    case 'phase_light':
      return `${meta.shortLabel} ${(d.phaseLightVariant ?? '1') === '3' ? 'L1/L2/L3' : 'L'}`;
    case 'spd':
      return `${meta.shortLabel} ${d.spdClass ?? ''} ${d.poles ? `${d.poles}P ` : ''}${d.widthModules}M`.trim();
    case 'energy_meter':
      return `${meta.shortLabel} ${d.meterPhases ?? '1F'} ${d.currentA ? `${d.currentA}A` : ''}`.trim();
    case 'din_socket':
      return `${meta.shortLabel} 2P+Z typ ${d.socketType ?? 'E'} ${d.currentA ?? 16}A`.trim();
    case 'dist_block':
      return `${meta.shortLabel} ${d.poles ? `${d.poles}P ` : ''}${d.widthModules}M ${d.currentA ?? ''}A`.trim();
    case 'blank':
      return `${meta.shortLabel} ${d.widthModules}M`;
    case 'custom':
      return d.symbolTag ? d.symbolTag : `${meta.shortLabel} ${d.widthModules}M`;
  }
}

export function emptyProject(name = 'Nowa rozdzielnica'): BoardProject {
  return {
    schemaVersion: 1,
    name,
    supply: '1F',
    rows: 4,
    modulesPerRow: 12,
    showLegend: true,
    devices: [],
  };
}

export function polesOptions(kind: DeviceKind): PoleCount[] {
  switch (kind) {
    case 'mcb':
    case 'switch':
    case 'fuse_switch':
    case 'spd':
      return [1, 2, 3, 4];
    case 'rcd':
      return [2, 4];
    case 'rcbo':
      return [2, 4];
    default:
      return [];
  }
}

export function widthFromPoles(kind: DeviceKind, poles: PoleCount, currentWidth?: number): number {
  if (kind === 'rcbo' && poles === 2) {
    // keep compact 1M if user already chose it
    return currentWidth === 1 ? 1 : 2;
  }
  if (kind === 'spd') {
    return poles;
  }
  return poles;
}

export function canEditWidth(kind: DeviceKind): boolean {
  return (
    kind === 'blank' ||
    kind === 'custom' ||
    kind === 'dist_block' ||
    kind === 'spd' ||
    kind === 'rcbo' ||
    kind === 'fuse_switch' ||
    kind === 'contactor' ||
    kind === 'energy_meter' ||
    kind === 'din_socket'
  );
}

export function widthRange(kind: DeviceKind): { min: number; max: number } {
  switch (kind) {
    case 'dist_block':
      return { min: 1, max: 12 };
    case 'spd':
      return { min: 1, max: 8 };
    case 'rcbo':
      return { min: 1, max: 4 };
    case 'fuse_switch':
      return { min: 1, max: 6 };
    case 'contactor':
      return { min: 1, max: 4 };
    case 'energy_meter':
      return { min: 1, max: 7 };
    case 'din_socket':
      return { min: 2, max: 4 };
    case 'blank':
    case 'custom':
      return { min: 1, max: 12 };
    default:
      return { min: 1, max: 4 };
  }
}

export function phaseLightOptions(): PhaseLightVariant[] {
  return ['1', '3'];
}

let _seq = 0;
export function newId(prefix = 'd'): string {
  _seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${_seq}`;
}
