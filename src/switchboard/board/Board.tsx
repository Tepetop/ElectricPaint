import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { createDevice } from "../model/catalog";
import type { ProjectAction } from "../model/reducer";
import { canPlace } from "../model/rules";
import type { DeviceKind, HistoryState } from "../model/types";
import { PX_PER_MM, computeLayout, hitTestSlot } from "./geometry";
import { BoardScene, type GhostPreview } from "./BoardScene";
import { DARK_THEME } from "./theme";

interface BoardProps {
  history: HistoryState;
  dispatch: (action: ProjectAction) => void;
  scale: number;
  onScaleChange: (s: number) => void;
  pan: { x: number; y: number };
  onPanChange: (pan: { x: number; y: number }) => void;
  pendingKind: DeviceKind | null;
  onCancelPending: () => void;
}

type DragMode =
  | { type: "pan"; lastX: number; lastY: number }
  | { type: "move"; id: string; widthModules: number }
  | { type: "place"; kind: DeviceKind; widthModules: number };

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
  history,
  dispatch,
  scale,
  onScaleChange,
  pan,
  onPanChange,
  pendingKind,
  onCancelPending,
}: BoardProps) {
  const project = history.present;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [ghost, setGhost] = useState<GhostPreview | null>(null);
  const [drag, setDrag] = useState<DragMode | null>(null);
  const layout = computeLayout(project);

  useEffect(() => {
    if (!pendingKind) return;
    const probe = createDevice(pendingKind, project.supply, 0, 0, "__w");
    setDrag({ type: "place", kind: pendingKind, widthModules: probe.widthModules });
  }, [pendingKind, project.supply]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && drag?.type === "place") {
        setDrag(null);
        setGhost(null);
        onCancelPending();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drag, onCancelPending]);

  const getSvg = useCallback(
    () => wrapRef.current?.querySelector("svg.board-svg") as SVGSVGElement | null,
    [],
  );

  const computeGhost = useCallback(
    (
      e: { clientX: number; clientY: number },
      widthModules: number,
      ignoreId?: string,
    ): GhostPreview | null => {
      const svg = getSvg();
      if (!svg) return null;
      const { x, y } = pointerToMm(e, svg, scale);
      const slot = hitTestSlot(project, layout, x, y, widthModules);
      if (!slot) return null;
      const probe = {
        id: ignoreId ?? "__ghost__",
        kind: "blank" as const,
        row: slot.row,
        startModule: slot.startModule,
        widthModules,
        label: "",
      };
      return { ...slot, widthModules, ok: canPlace(project, probe, ignoreId) };
    },
    [getSvg, layout, project, scale],
  );

  const onDevicePointerDown = (id: string, e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    if (drag?.type === "place") return;
    e.preventDefault();
    const device = project.devices.find((d) => d.id === id);
    if (!device) return;
    dispatch({ type: "SELECT", id });
    setDrag({ type: "move", id, widthModules: device.widthModules });
    setGhost(computeGhost(e, device.widthModules, id));
  };

  const onBackgroundPointerDown = (e: ReactPointerEvent) => {
    if (drag?.type === "place") return;
    if (e.button === 0 && !e.altKey) {
      dispatch({ type: "SELECT", id: null });
    }
    if (e.button === 0 || e.button === 1) {
      e.preventDefault();
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
    }
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!drag) return;
    if (drag.type === "pan") {
      onPanChange({
        x: pan.x + (e.clientX - drag.lastX),
        y: pan.y + (e.clientY - drag.lastY),
      });
      setDrag({ type: "pan", lastX: e.clientX, lastY: e.clientY });
      return;
    }
    setGhost(computeGhost(e, drag.widthModules, drag.type === "move" ? drag.id : undefined));
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    if (!drag) return;
    if (drag.type === "pan") {
      setDrag(null);
      return;
    }

    const g = computeGhost(e, drag.widthModules, drag.type === "move" ? drag.id : undefined);
    if (g?.ok) {
      if (drag.type === "move") {
        dispatch({
          type: "MOVE_DEVICE",
          id: drag.id,
          row: g.row,
          startModule: g.startModule,
        });
      } else {
        dispatch({
          type: "ADD_DEVICE",
          kind: drag.kind,
          row: g.row,
          startModule: g.startModule,
        });
        onCancelPending();
      }
    } else if (drag.type === "place") {
      setGhost(g);
      return;
    }

    setDrag(null);
    setGhost(null);
  };

  const onWheel = (e: ReactWheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    onScaleChange(Math.min(3, Math.max(0.35, +(scale * factor).toFixed(3))));
  };

  return (
    <div
      className="sb-board-viewport"
      ref={wrapRef}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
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
        {drag?.type === "place"
          ? "Kliknij na szynę, aby położyć aparat · Esc anuluje"
          : "Kółko = zoom · przeciągnij tło = pan"}
      </div>
    </div>
  );
}
