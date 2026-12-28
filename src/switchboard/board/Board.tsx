import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import type { ProjectAction } from "../model/reducer";
import { canPlace } from "../model/rules";
import type { HistoryState } from "../model/types";
import {
  MODULE_MM,
  PX_PER_MM,
  boardSizePx,
  clampBoardScale,
  computeLayout,
  fitBoardView,
  hitTestEmptyModule,
  hitTestSlot,
  zoomAtPoint,
} from "./geometry";
import { BoardScene, type GhostPreview } from "./BoardScene";
import { DARK_THEME } from "./theme";

interface BoardProps {
  active: boolean;
  history: HistoryState;
  dispatch: (action: ProjectAction) => void;
  scale: number;
  pan: { x: number; y: number };
  needsFit: boolean;
  onViewChange: (view: { scale: number; pan: { x: number; y: number } }) => void;
  onPanChange: (pan: { x: number; y: number }) => void;
  onEmptySlot: (slot: { row: number; startModule: number }) => void;
  onBackgroundClick: () => void;
}

type DragMode =
  | { type: "pan"; lastX: number; lastY: number }
  | { type: "pendingPan"; startX: number; startY: number; deselect: boolean }
  | { type: "move"; id: string; widthModules: number; offset: number };

const CLICK_PX = 4;

function pointerToMm(
  e: { clientX: number; clientY: number },
  svg: SVGSVGElement,
  scale: number,
): { x: number; y: number } {
  const rect = svg.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / (PX_PER_MM * scale),
    y: (e.clientY - rect.top) / (PX_PER_MM * scale),
  };
}

export function Board({
  active,
  history,
  dispatch,
  scale,
  pan,
  needsFit,
  onViewChange,
  onPanChange,
  onEmptySlot,
  onBackgroundClick,
}: BoardProps) {
  const project = history.present;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ghost, setGhost] = useState<GhostPreview | null>(null);
  const [drag, setDrag] = useState<DragMode | null>(null);
  const layout = computeLayout(project);

  useLayoutEffect(() => {
    if (!active || !needsFit) return;
    const el = wrapRef.current;
    if (!el) return;

    const applyFit = () => {
      const view = fitBoardView(
        { width: el.clientWidth, height: el.clientHeight },
        boardSizePx(project),
      );
      if (view) onViewChange(view);
    };

    applyFit();
    const observer = new ResizeObserver(applyFit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [active, needsFit, onViewChange, project]);

  const getSvg = useCallback(
    () => wrapRef.current?.querySelector("svg.board-svg") as SVGSVGElement | null,
    [],
  );

  const computeGhost = useCallback(
    (
      e: { clientX: number; clientY: number },
      mode: Extract<DragMode, { type: "move" }>,
    ): GhostPreview | null => {
      const svg = getSvg();
      if (!svg) return null;
      const { x, y } = pointerToMm(e, svg, scale);
      const slot = hitTestSlot(project, layout, x - mode.offset, y, mode.widthModules);
      if (!slot) return null;
      const probe = {
        id: mode.id,
        kind: "blank" as const,
        row: slot.row,
        startModule: slot.startModule,
        widthModules: mode.widthModules,
        label: "",
      };
      return { ...slot, widthModules: mode.widthModules, ok: canPlace(project, probe, mode.id) };
    },
    [getSvg, layout, project, scale],
  );

  const onDevicePointerDown = (id: string, e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const device = project.devices.find((d) => d.id === id);
    const svg = getSvg();
    if (!device || !svg) return;
    dispatch({ type: "SELECT", id });
    // Clicking the outer edge of a wide device must only select it, not move it.
    const center = layout.moduleX(device.startModule) + device.widthModules * MODULE_MM / 2;
    const offset = pointerToMm(e, svg, scale).x - center;
    setDrag({ type: "move", id, widthModules: device.widthModules, offset });
  };

  const onBackgroundPointerDown = (e: ReactPointerEvent) => {
    if (e.button === 1) {
      e.preventDefault();
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    if (e.altKey) {
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
      return;
    }
    setDrag({ type: "pendingPan", startX: e.clientX, startY: e.clientY, deselect: true });
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag) return;
    if (drag.type === "pendingPan") {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (dx * dx + dy * dy < CLICK_PX * CLICK_PX) return;
      if (drag.deselect) dispatch({ type: "SELECT", id: null });
      onPanChange({
        x: pan.x + dx,
        y: pan.y + dy,
      });
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
      return;
    }
    if (drag.type === "pan") {
      onPanChange({
        x: pan.x + (e.clientX - drag.lastX),
        y: pan.y + (e.clientY - drag.lastY),
      });
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
      return;
    }
    setGhost(computeGhost(e, drag));
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    if (!drag) return;
    if (drag.type === "pendingPan") {
      const svg = getSvg();
      setDrag(null);
      if (!svg) {
        onBackgroundClick();
        return;
      }
      const { x, y } = pointerToMm(e, svg, scale);
      const slot = hitTestEmptyModule(project, layout, x, y);
      if (slot) onEmptySlot(slot);
      else onBackgroundClick();
      return;
    }
    if (drag.type === "pan") {
      setDrag(null);
      return;
    }

    const g = computeGhost(e, drag);
    if (g?.ok) {
      const device = project.devices.find(d => d.id === drag.id);
      if (device && (device.row !== g.row || device.startModule !== g.startModule)) {
        dispatch({
          type: "MOVE_DEVICE",
          id: drag.id,
          row: g.row,
          startModule: g.startModule,
        });
      }
    }

    setDrag(null);
    setGhost(null);
  };

  const onWheel = (e: ReactWheelEvent) => {
    e.preventDefault();
    const el = wrapRef.current;
    if (!el) return;
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    const nextScale = clampBoardScale(+(scale * factor).toFixed(3));
    if (nextScale === scale) return;
    const rect = el.getBoundingClientRect();
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    onViewChange({
      scale: nextScale,
      pan: zoomAtPoint(pan, scale, nextScale, point),
    });
  };

  return (
    <div
      className="sb-board-viewport"
      ref={wrapRef}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => setGhost(null)}
      onWheel={onWheel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div
        className="sb-board-world"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: "0 0",
        }}
      >
        <BoardScene
          project={project}
          theme={DARK_THEME}
          selectedId={history.selectedId}
          ghost={ghost}
          interactive
          onDevicePointerDown={onDevicePointerDown}
          onBackgroundPointerDown={onBackgroundPointerDown}
        />
      </div>
      <div className="sb-board-hint">
        Kółko = zoom · przeciągnij tło = pan · kliknij pustą szynę, aby dodać aparat
      </div>
    </div>
  );
}
