import { findModel } from './models';
import type {
  BoardProject,
  Curve,
  DeviceItem,
  DeviceKind,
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
  { kind: 'phase_light', label: 'Kontrolka faz', shortLabel: 'LED', accent: '#eab308' },
  { kind: 'spd', label: 'Ogranicznik przepięć', shortLabel: 'SPD', accent: '#a855f7' },
  { kind: 'dist_block', label: 'Blok rozdzielczy', shortLabel: 'Blok', accent: '#64748b' },
  { kind: 'blank', label: 'Zaślepka', shortLabel: 'Blank', accent: '#475569' },
  { kind: 'custom', label: 'Aparat własny', shortLabel: 'Custom', accent: '#ec4899' },
];

export const MCB_CURRENTS = [2, 6, 10, 13, 16, 20, 25, 32, 40, 50, 63] as const;
export const RCD_CURRENTS = [25, 40, 63, 80, 100] as const;
export const RCBO_CURRENTS = [6, 10, 13, 16, 20, 25, 32] as const;
export const SWITCH_CURRENTS = [40, 63, 80, 100, 125] as const;
export const DIST_CURRENTS = [24, 32, 63, 80, 100, 125, 160] as const;
export const CURVES: Curve[] = ['B', 'C', 'D'];
export const RCD_TYPES: RcdType[] = ['AC', 'A', 'F', 'B'];
export const SPD_CLASSES: SpdClass[] = ['T1+T2', 'T2'];
export const SENSITIVITIES = [30, 100, 300] as const;

export function kindMeta(kind: DeviceKind): KindMeta {
  return KIND_META.find((k) => k.kind === kind)!;
}

export function defaultPoles(kind: DeviceKind, supply: SupplySystem): PoleCount | undefined {
  switch (kind) {
    case 'mcb':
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
      return p ?? 1;
    case 'rcbo':
      if (p === 4) return 4;
      return 2; // standard 2M for 2P; 1M compact available via inspector
    case 'spd':
      return p ?? 2;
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
      return { ...base, poles, curve: 'B', currentA: 16 };
    case 'rcd':
      return { ...base, poles, currentA: 40, sensitivityMa: 30, rcdType: 'A' };
    case 'rcbo':
      return { ...base, poles, curve: 'B', currentA: 16, sensitivityMa: 30, rcdType: 'A' };
    case 'switch':
      return { ...base, poles, currentA: 63 };
    case 'phase_light':
      return { ...base, phaseLightVariant: supply === '3F' ? '3' : '1' };
    case 'spd':
      return { ...base, poles, spdClass: 'T2' };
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
      return `${meta.shortLabel} ${d.curve ?? ''}${d.currentA ?? ''} ${d.poles ?? ''}P`.trim();
    case 'rcd':
      return `${meta.shortLabel} ${d.poles ?? ''}P ${d.currentA ?? ''}A ${d.sensitivityMa ?? ''}mA typ ${d.rcdType ?? ''}`.trim();
    case 'rcbo':
      return `${meta.shortLabel} ${d.curve ?? ''}${d.currentA ?? ''} ${d.poles ?? ''}P ${d.sensitivityMa ?? ''}mA typ ${d.rcdType ?? ''}`.trim();
    case 'switch':
      return `${meta.shortLabel} ${d.poles ?? ''}P ${d.currentA ?? ''}A`.trim();
    case 'phase_light':
      return `${meta.shortLabel} ${(d.phaseLightVariant ?? '1') === '3' ? 'L1/L2/L3' : 'L'}`;
    case 'spd':
      return `${meta.shortLabel} ${d.spdClass ?? ''} ${d.widthModules}M`.trim();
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
      return [1, 2, 3, 4];
    case 'rcd':
      return [2, 4];
    case 'rcbo':
      return [2, 4];
    case 'spd':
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
    // poles suggest default; keep manual width if already set differently only when same poles width matches
    return poles;
  }
  return poles;
}

export function canEditWidth(kind: DeviceKind): boolean {
  return kind === 'blank' || kind === 'custom' || kind === 'dist_block' || kind === 'spd' || kind === 'rcbo';
}

export function widthRange(kind: DeviceKind): { min: number; max: number } {
  switch (kind) {
    case 'dist_block':
      return { min: 1, max: 12 };
    case 'spd':
      return { min: 1, max: 8 };
    case 'rcbo':
      return { min: 1, max: 4 };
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
