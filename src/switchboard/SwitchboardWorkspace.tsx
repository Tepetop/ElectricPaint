import { useCallback, useEffect, useRef, useState } from "react";
import { isTauri } from "../services/desktop";
import { Board } from "./board/Board";
import { boardSizePx, clampBoardScale, fitBoardView, zoomAtPoint } from "./board/geometry";
import type { ResizeBlock } from "./model/reducer";
import type { PickerItem } from "./model/picker";
import {
  createNewBoardProject,
  exportBoardPng,
  exportBoardSvg,
  openBoardProjectFile,
  saveBoardProject,
} from "./services/boardFiles";
import {
  dispatchBoard,
  getBoardState,
  setBoardPan,
  setBoardView,
  setExportTheme,
  useBoard,
} from "./state/boardStore";
import { DevicePicker } from "./ui/DevicePicker";
import { Inspector } from "./ui/Inspector";
import { StatusBar } from "./ui/StatusBar";
import { TopBar } from "./ui/TopBar";
import "./switchboard.css";

type Props = {
  active: boolean;
};

type PlaceSlot = { row: number; startModule: number };

export function SwitchboardWorkspace({ active }: Props) {
  const history = useBoard((s) => s.history);
  const scale = useBoard((s) => s.scale);
  const pan = useBoard((s) => s.pan);
  const needsFit = useBoard((s) => s.needsFit);
  const exportTheme = useBoard((s) => s.exportTheme);
  const dirty = useBoard((s) => s.dirty);
  const filePath = useBoard((s) => s.filePath);
  const [resizeBlock, setResizeBlock] = useState<ResizeBlock | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [placeSlot, setPlaceSlot] = useState<PlaceSlot | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  }, []);

  const dispatch = useCallback((action: Parameters<typeof dispatchBoard>[0]) => {
    if (action.type === "REQUEST_RESIZE" && !action.confirmDrop) {
      const block = dispatchBoard(action);
      if (block) {
        setResizeBlock(block);
        return;
      }
      return;
    }
    dispatchBoard(action);
  }, []);

  const fitBoard = useCallback(() => {
    const viewport = document.querySelector<HTMLElement>(".sb-workspace:not([hidden]) .sb-board-viewport");
    const current = getBoardState();
    if (!viewport) return;
    const view = fitBoardView(
      { width: viewport.clientWidth, height: viewport.clientHeight },
      boardSizePx(current.history.present),
    );
    if (view) setBoardView(view);
  }, []);

  const zoomBy = useCallback((factor: number) => {
    const viewport = document.querySelector<HTMLElement>(".sb-workspace:not([hidden]) .sb-board-viewport");
    const current = getBoardState();
    const next = clampBoardScale(current.scale * factor);
    if (next === current.scale) return;
    if (!viewport || viewport.clientWidth < 10 || viewport.clientHeight < 10) {
      setBoardView({ scale: next, pan: current.pan });
      return;
    }
    setBoardView({
      scale: next,
      pan: zoomAtPoint(current.pan, current.scale, next, {
        x: viewport.clientWidth / 2,
        y: viewport.clientHeight / 2,
      }),
    });
  }, []);

  useEffect(() => {
    window.__sb = { dispatch: dispatchBoard, getState: getBoardState };
    return () => {
      delete window.__sb;
    };
  }, []);

  useEffect(() => {
    if (history.selectedId) setPlaceSlot(null);
  }, [history.selectedId]);

  useEffect(() => {
    if (!placeSlot) return;
    const project = history.present;
    if (placeSlot.row >= project.rows || placeSlot.startModule >= project.modulesPerRow) {
      setPlaceSlot(null);
    }
  }, [history.present, placeSlot]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (e.key === "Escape") {
        setPlaceSlot(null);
        dispatchBoard({ type: "SELECT", id: null });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        dispatchBoard({ type: "UNDO" });
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        dispatchBoard({ type: "REDO" });
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && history.selectedId) {
        e.preventDefault();
        dispatchBoard({ type: "DUPLICATE_DEVICE", id: history.selectedId });
        return;
      }
      if (!typing && (e.key === "Delete" || e.key === "Backspace") && history.selectedId) {
        e.preventDefault();
        dispatchBoard({ type: "DELETE_DEVICE", id: history.selectedId });
        return;
      }
      if (!typing && (e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        fitBoard();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, fitBoard, history.selectedId]);

  const onOpenJson = () => {
    void (async () => {
      try {
        if (isTauri()) {
          await openBoardProjectFile();
          showToast("Wczytano projekt");
          return;
        }
        fileRef.current?.click();
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Błąd otwierania");
      }
    })();
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      await openBoardProjectFile(file);
      showToast("Wczytano projekt");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Błąd importu");
    }
  };

  const onNewProject = () => {
    if (
      history.present.devices.length > 0 &&
      !window.confirm("Utworzyć nowy projekt? Bieżący układ zostanie zastąpiony (można cofnąć).")
    ) {
      return;
    }
    createNewBoardProject();
    setPlaceSlot(null);
  };

  const onPick = (item: PickerItem) => {
    if (!placeSlot) return;
    dispatchBoard({
      type: "ADD_DEVICE",
      kind: item.kind,
      modelId: item.modelId,
      row: placeSlot.row,
      startModule: placeSlot.startModule,
    });
  };

  const showPicker = placeSlot !== null && !history.selectedId;
  const showInspector = !!history.selectedId;
  const showSide = showPicker || showInspector;

  return (
    <div className="sb-workspace" hidden={!active} data-testid="switchboard-workspace">
      <TopBar
        history={history}
        dispatch={dispatch}
        scale={scale}
        onZoomOut={() => zoomBy(1 / 1.15)}
        onZoomIn={() => zoomBy(1.15)}
        onFit={fitBoard}
        exportTheme={exportTheme}
        onExportThemeChange={setExportTheme}
        onSaveJson={() => {
          void saveBoardProject(false).catch((e) =>
            showToast(e instanceof Error ? e.message : "Błąd zapisu"),
          );
        }}
        onSaveJsonAs={() => {
          void saveBoardProject(true).catch((e) =>
            showToast(e instanceof Error ? e.message : "Błąd zapisu"),
          );
        }}
        onOpenJson={onOpenJson}
        onExportSvg={() => {
          void exportBoardSvg().catch((e) =>
            showToast(e instanceof Error ? e.message : "Błąd SVG"),
          );
        }}
        onExportPng={() => {
          void exportBoardPng().catch((e) =>
            showToast(e instanceof Error ? e.message : "Błąd PNG"),
          );
        }}
        onNewProject={onNewProject}
        onRequestResize={(rows, modules) =>
          dispatch({ type: "REQUEST_RESIZE", rows, modulesPerRow: modules })
        }
        dirty={dirty}
        filePath={filePath}
      />

      <div className={showSide ? "sb-workspace-body has-side" : "sb-workspace-body"}>
        <Board
          active={active}
          history={history}
          dispatch={dispatchBoard}
          scale={scale}
          pan={pan}
          needsFit={needsFit}
          onViewChange={setBoardView}
          onPanChange={setBoardPan}
          onEmptySlot={(slot) => {
            dispatchBoard({ type: "SELECT", id: null });
            setPlaceSlot(slot);
          }}
          onBackgroundClick={() => {
            dispatchBoard({ type: "SELECT", id: null });
            setPlaceSlot(null);
          }}
        />
        {showPicker && placeSlot ? (
          <DevicePicker project={history.present} slot={placeSlot} onPick={onPick} />
        ) : null}
        {showInspector ? (
          <Inspector
            project={history.present}
            selectedId={history.selectedId}
            dispatch={dispatchBoard}
          />
        ) : null}
      </div>

      <StatusBar
        mode={showInspector ? "inspect" : showPicker ? "picker" : "board"}
        scale={scale}
        rows={history.present.rows}
        modulesPerRow={history.present.modulesPerRow}
        supply={history.present.supply}
        dirty={dirty}
      />

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden-file"
        data-testid="open-board-json"
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {resizeBlock ? (
        <div className="modal-backdrop">
          <div className="modal" role="dialog" aria-modal="true">
            <h3>Zmniejszenie obudowy</h3>
            <p>
              {resizeBlock.victims.length} aparat(ów) wypadnie poza nowy obrys (
              {resizeBlock.rows} rzędów × {resizeBlock.modulesPerRow} modułów) i zostanie
              usuniętych.
            </p>
            <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
              <button type="button" onClick={() => setResizeBlock(null)}>
                Anuluj
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => {
                  dispatchBoard({
                    type: "REQUEST_RESIZE",
                    rows: resizeBlock.rows,
                    modulesPerRow: resizeBlock.modulesPerRow,
                    confirmDrop: true,
                  });
                  setResizeBlock(null);
                }}
              >
                Usuń i zmniejsz
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? <div className="sb-toast">{toast}</div> : null}
    </div>
  );
}
