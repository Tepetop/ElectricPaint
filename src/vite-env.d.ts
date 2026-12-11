/// <reference types="vite/client" />

declare module "pdfjs-dist/build/pdf.worker.min.mjs?url" {
  const workerUrl: string;
  export default workerUrl;
}

import type { Point, SymbolKind } from "./domain/types";
import type { EditorState, Tool } from "./state/editorStore";
import type { ProjectAction } from "./switchboard/model/reducer";
import type { BoardUiState } from "./switchboard/state/boardStore";

declare global {
  interface Window {
    __ep?: {
      placeAt: (point: Point) => void;
      selectIds: (ids: string[], additive?: boolean) => void;
      setPendingSymbol: (kind: SymbolKind) => void;
      setTool: (tool: Tool) => void;
      finishCable: () => void;
      getEditorState: () => EditorState;
    };
    __sb?: {
      dispatch: (action: ProjectAction) => unknown;
      getState: () => BoardUiState;
    };
  }
}

export {};

