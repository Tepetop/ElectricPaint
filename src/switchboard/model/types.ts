export type SupplySystem = '1F' | '3F';

export type DeviceKind =
  | 'mcb'
  | 'rcd'
  | 'rcbo'
  | 'switch'
  | 'phase_light'
  | 'spd'
  | 'dist_block'
  | 'blank'
  | 'custom';

export type PoleCount = 1 | 2 | 3 | 4;
export type Curve = 'B' | 'C' | 'D';
export type RcdType = 'AC' | 'A' | 'F' | 'B';
export type SpdClass = 'T1+T2' | 'T2';
export type PhaseLightVariant = '1' | '3';
export type ExportTheme = 'print' | 'dark';

export interface DeviceItem {
  id: string;
  kind: DeviceKind;
  modelId?: string;
  row: number;
  startModule: number;
  widthModules: number;
  poles?: PoleCount;
  curve?: Curve;
  currentA?: number;
  sensitivityMa?: 10 | 30 | 100 | 300;
  rcdType?: RcdType;
  spdClass?: SpdClass;
  phaseLightVariant?: PhaseLightVariant;
  label: string;
  symbolTag?: string;
  customColor?: string;
}

export interface BoardProject {
  schemaVersion: 1;
  name: string;
  supply: SupplySystem;
  rows: number;
  modulesPerRow: number;
  showLegend: boolean;
  devices: DeviceItem[];
}

export interface CircuitNumber {
  deviceId: string;
  number: number;
}

export interface HistoryState {
  past: BoardProject[];
  present: BoardProject;
  future: BoardProject[];
  selectedId: string | null;
}

export const HISTORY_LIMIT = 50;
export const MIN_ROWS = 1;
export const MAX_ROWS = 8;
export const MIN_MODULES = 4;
export const MAX_MODULES = 36;
export const DEFAULT_ROWS = 4;
export const DEFAULT_MODULES = 12;
