import { useSyncExternalStore } from "react";
import { createInitialState, reduceHistory, type ProjectAction, type ResizeBlock } from "../model/reducer";
import { bootProject, saveToStorage } from "../model/storage";
import type { BoardProject, DeviceKind, ExportTheme, HistoryState } from "../model/types";

export type BoardUiState = {
  history: HistoryState;
  scale: number;
  pan: { x: number; y: number };
  needsFit: boolean;
  pending: { kind: DeviceKind; modelId?: string } | null;
  exportTheme: ExportTheme;
  filePath: string | null;
  dirty: boolean;
  editRevision: number;
  savedRevision: number;
};

const listeners = new Set<() => void>();

let state: BoardUiState = {
  history: createInitialState(bootProject()),
  scale: 1,
  pan: { x: 40, y: 40 },
  needsFit: true,
  pending: null,
  exportTheme: "print",
  filePath: null,
  dirty: false,
  editRevision: 0,
  savedRevision: 0,
};

function emit() {
  for (const listener of listeners) listener();
}

function setState(patch: Partial<BoardUiState>) {
  state = { ...state, ...patch };
  emit();
}

export function getBoardState(): BoardUiState {
  return state;
}

export function subscribeBoard(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useBoard<T>(selector: (s: BoardUiState) => T): T {
  return useSyncExternalStore(
    subscribeBoard,
    () => selector(state),
    () => selector(state),
  );
}

export function hasUnsavedBoard(): boolean {
  return state.dirty;
}

function persistAutosave(project: BoardProject) {
  saveToStorage(project);
}

export function dispatchBoard(action: ProjectAction): ResizeBlock | null {
  if (action.type === "SELECT") {
    setState({ history: { ...state.history, selectedId: action.id } });
    return null;
  }

  const result = reduceHistory(state.history, action);
  if (result.resizeBlock) return result.resizeBlock;

  const next = result.state;
  const projectChanged = next.present !== state.history.present;
  const editRevision = projectChanged ? state.editRevision + 1 : state.editRevision;
  const dirty = projectChanged ? true : state.dirty;
  setState({ history: next, dirty, editRevision });
  if (projectChanged) persistAutosave(next.present);
  return null;
}

export function setBoardScale(scale: number) {
  setState({ scale, needsFit: false });
}

export function setBoardPan(pan: { x: number; y: number }) {
  setState({ pan, needsFit: false });
}

export function setBoardView(view: { scale: number; pan: { x: number; y: number } }) {
  setState({ scale: view.scale, pan: view.pan, needsFit: false });
}

export function setPending(pending: BoardUiState["pending"]) {
  setState({ pending });
}

export function setExportTheme(exportTheme: ExportTheme) {
  setState({ exportTheme });
}

export function markBoardSaved(filePath: string | null) {
  setState({
    dirty: false,
    savedRevision: state.editRevision,
    filePath: filePath ?? state.filePath,
  });
}

export function loadBoardProject(project: BoardProject, filePath: string | null) {
  const history = createInitialState(project);
  persistAutosave(project);
  setState({
    history,
    pending: null,
    filePath,
    dirty: false,
    editRevision: 0,
    savedRevision: 0,
    needsFit: true,
  });
}

export function newBoardProject() {
  const history = createInitialState();
  persistAutosave(history.present);
  setState({
    history,
    pending: null,
    filePath: null,
    dirty: false,
    editRevision: 0,
    savedRevision: 0,
    needsFit: true,
  });
}

export function resetBoardForTests() {
  state = {
    history: createInitialState(),
    scale: 1,
    pan: { x: 40, y: 40 },
    needsFit: true,
    pending: null,
    exportTheme: "print",
    filePath: null,
    dirty: false,
    editRevision: 0,
    savedRevision: 0,
  };
  emit();
}
