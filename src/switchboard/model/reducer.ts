import { createDevice, newId, widthFromPoles } from './catalog';
import {
  canPlace,
  devicesOutOfBounds,
  findFirstFreeSlot,
  placeWithNewWidth,
} from './rules';
import type {
  BoardProject,
  DeviceItem,
  DeviceKind,
  HistoryState,
  PoleCount,
  SupplySystem,
} from './types';
import { HISTORY_LIMIT, MAX_MODULES, MAX_ROWS, MIN_MODULES, MIN_ROWS } from './types';
import { emptyProject } from './catalog';

export type ProjectAction =
  | { type: 'SET_NAME'; name: string }
  | { type: 'SET_SUPPLY'; supply: SupplySystem }
  | { type: 'SET_SHOW_LEGEND'; show: boolean }
  | { type: 'REQUEST_RESIZE'; rows: number; modulesPerRow: number; confirmDrop?: boolean }
  | { type: 'ADD_DEVICE'; kind: DeviceKind; row: number; startModule: number }
  | { type: 'MOVE_DEVICE'; id: string; row: number; startModule: number }
  | { type: 'UPDATE_DEVICE'; id: string; patch: Partial<DeviceItem> }
  | { type: 'DELETE_DEVICE'; id: string }
  | { type: 'DUPLICATE_DEVICE'; id: string }
  | { type: 'SELECT'; id: string | null }
  | { type: 'NEW_PROJECT' }
  | { type: 'LOAD_PROJECT'; project: BoardProject }
  | { type: 'UNDO' }
  | { type: 'REDO' };

export interface ResizeBlock {
  rows: number;
  modulesPerRow: number;
  victims: DeviceItem[];
}

export interface ReduceResult {
  state: HistoryState;
  /** When set, UI should ask user to confirm dropping these devices. */
  resizeBlock?: ResizeBlock;
}

function pushHistory(state: HistoryState, next: BoardProject, selectedId?: string | null): HistoryState {
  const past = [...state.past, state.present].slice(-HISTORY_LIMIT);
  return {
    past,
    present: next,
    future: [],
    selectedId: selectedId === undefined ? state.selectedId : selectedId,
  };
}

function clampDims(rows: number, modules: number): { rows: number; modulesPerRow: number } {
  return {
    rows: Math.min(MAX_ROWS, Math.max(MIN_ROWS, Math.round(rows))),
    modulesPerRow: Math.min(MAX_MODULES, Math.max(MIN_MODULES, Math.round(modules))),
  };
}

export function createInitialState(project?: BoardProject): HistoryState {
  return {
    past: [],
    present: project ?? emptyProject(),
    future: [],
    selectedId: null,
  };
}

export function reduceHistory(state: HistoryState, action: ProjectAction): ReduceResult {
  switch (action.type) {
    case 'UNDO': {
      if (state.past.length === 0) return { state };
      const previous = state.past[state.past.length - 1]!;
      return {
        state: {
          past: state.past.slice(0, -1),
          present: previous,
          future: [state.present, ...state.future],
          selectedId: state.selectedId && previous.devices.some((d) => d.id === state.selectedId)
            ? state.selectedId
            : null,
        },
      };
    }
    case 'REDO': {
      if (state.future.length === 0) return { state };
      const next = state.future[0]!;
      return {
        state: {
          past: [...state.past, state.present],
          present: next,
          future: state.future.slice(1),
          selectedId: state.selectedId && next.devices.some((d) => d.id === state.selectedId)
            ? state.selectedId
            : null,
        },
      };
    }
    case 'SELECT':
      return { state: { ...state, selectedId: action.id } };
    case 'NEW_PROJECT':
      return { state: createInitialState(emptyProject()) };
    case 'LOAD_PROJECT':
      return { state: createInitialState(action.project) };
    case 'SET_NAME':
      return {
        state: pushHistory(state, { ...state.present, name: action.name }),
      };
    case 'SET_SUPPLY':
      return {
        state: pushHistory(state, { ...state.present, supply: action.supply }),
      };
    case 'SET_SHOW_LEGEND':
      return {
        state: pushHistory(state, { ...state.present, showLegend: action.show }),
      };
    case 'REQUEST_RESIZE': {
      const dims = clampDims(action.rows, action.modulesPerRow);
      if (dims.rows === state.present.rows && dims.modulesPerRow === state.present.modulesPerRow) {
        return { state };
      }
      const victims = devicesOutOfBounds(state.present, dims.rows, dims.modulesPerRow);
      if (victims.length > 0 && !action.confirmDrop) {
        return { state, resizeBlock: { ...dims, victims } };
      }
      const keep = state.present.devices.filter(
        (d) => !victims.some((v) => v.id === d.id),
      );
      const next: BoardProject = {
        ...state.present,
        rows: dims.rows,
        modulesPerRow: dims.modulesPerRow,
        devices: keep,
      };
      const selectedStill =
        state.selectedId && keep.some((d) => d.id === state.selectedId)
          ? state.selectedId
          : null;
      return { state: pushHistory(state, next, selectedStill) };
    }
    case 'ADD_DEVICE': {
      const device = createDevice(
        action.kind,
        state.present.supply,
        action.row,
        action.startModule,
        newId(),
      );
      if (!canPlace(state.present, device)) return { state };
      const next: BoardProject = {
        ...state.present,
        devices: [...state.present.devices, device],
      };
      return { state: pushHistory(state, next, device.id) };
    }
    case 'MOVE_DEVICE': {
      const device = state.present.devices.find((d) => d.id === action.id);
      if (!device) return { state };
      const moved: DeviceItem = {
        ...device,
        row: action.row,
        startModule: action.startModule,
      };
      if (!canPlace(state.present, moved, device.id)) return { state };
      const next: BoardProject = {
        ...state.present,
        devices: state.present.devices.map((d) => (d.id === action.id ? moved : d)),
      };
      return { state: pushHistory(state, next, action.id) };
    }
    case 'UPDATE_DEVICE': {
      const device = state.present.devices.find((d) => d.id === action.id);
      if (!device) return { state };

      let patched: DeviceItem = { ...device, ...action.patch, id: device.id, kind: device.kind };

      if (action.patch.poles !== undefined && action.patch.poles !== device.poles) {
        const poles = action.patch.poles as PoleCount;
        const newWidth = widthFromPoles(device.kind, poles, device.widthModules);
        const placed = placeWithNewWidth(state.present, { ...patched, poles }, newWidth);
        if (!placed) return { state };
        patched = { ...placed, poles };
      } else if (
        action.patch.widthModules !== undefined &&
        action.patch.widthModules !== device.widthModules
      ) {
        const placed = placeWithNewWidth(state.present, patched, action.patch.widthModules);
        if (!placed) return { state };
        patched = placed;
      } else if (!canPlace(state.present, patched, device.id)) {
        return { state };
      }

      const next: BoardProject = {
        ...state.present,
        devices: state.present.devices.map((d) => (d.id === action.id ? patched : d)),
      };
      return { state: pushHistory(state, next) };
    }
    case 'DELETE_DEVICE': {
      const next: BoardProject = {
        ...state.present,
        devices: state.present.devices.filter((d) => d.id !== action.id),
      };
      return {
        state: pushHistory(
          state,
          next,
          state.selectedId === action.id ? null : state.selectedId,
        ),
      };
    }
    case 'DUPLICATE_DEVICE': {
      const device = state.present.devices.find((d) => d.id === action.id);
      if (!device) return { state };
      const slot = findFirstFreeSlot(state.present, device.widthModules, device.row);
      if (!slot) return { state };
      const copy: DeviceItem = {
        ...structuredClone(device),
        id: newId(),
        row: slot.row,
        startModule: slot.startModule,
      };
      const next: BoardProject = {
        ...state.present,
        devices: [...state.present.devices, copy],
      };
      return { state: pushHistory(state, next, copy.id) };
    }
    default:
      return { state };
  }
}
