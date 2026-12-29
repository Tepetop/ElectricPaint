export type SupplySystem = '1F' | '3F';

export type DeviceKind =
  | 'mcb'
  | 'rcd'
  | 'rcbo'
  | 'switch'
  | 'fuse_switch'
  | 'contactor'
  | 'phase_light'
  | 'spd'
  | 'energy_meter'
  | 'din_socket'
  | 'dist_block'
  | 'blank'
  | 'custom';

export type PoleCount = 1 | 2 | 3 | 4;
export type Curve = 'B' | 'C' | 'D';
export type RcdType = 'AC' | 'A' | 'F' | 'B';
export type SpdClass = 'T1+T2' | 'T2' | 'T3';
export type PhaseLightVariant = '1' | '3';
export type BreakingCapacityKa = 6 | 10;
export type ContactorContacts = '1Z' | '2Z' | '1Z+1R' | '2R' | '4Z' | '2Z+2R' | '3Z+1R' | '4R';
export type CoilVoltage = '230V AC' | '24V AC/DC';
export type FuseSize = '10x38' | 'D01' | 'D02' | '14x51';
export type MeterPhases = '1F' | '3F';
export type DinSocketType = 'E' | 'F';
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
  breakingCapacityKa?: BreakingCapacityKa;
  sensitivityMa?: 10 | 30 | 100 | 300;
  rcdType?: RcdType;
  spdClass?: SpdClass;
  phaseLightVariant?: PhaseLightVariant;
  contactConfig?: ContactorContacts;
  coilVoltage?: CoilVoltage;
  fuseSize?: FuseSize;
  meterPhases?: MeterPhases;
  socketType?: DinSocketType;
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
