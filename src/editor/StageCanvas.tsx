import Konva from "konva";
import { useEffect, useMemo, useRef, useState } from "react";
import { Circle, Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from "react-konva";
import { SYMBOL_SIZE, CABLE_CHOICE_SCREEN_PX, cableDash, cableHitStrokeWidth, cablesNearPoint, findClosestCableSegment, formatScaleLength, labelOffsetFromWorld, pickCablesAtPoint, polylineToFlat, segmentMidpoint, snapCablePoint, snapPoint, symbolLabelFontSize, symbolLabelPosition } from "../domain/geometry";
import { GRID_SIZE, isCable, isSymbol, isText, type CableRoute, type OverlayElement, type Point } from "../domain/types";
import {
  canvasPointFromScreen,
  clearSelection,
  clickScalePoint,
  commitCablePoints,
  commitElementPatch,
  commitMove,
  commitCableSegment,
  connectSymbolToCableDraft,
  finishCable,
  insertCablePoint,
  placeAt,
  previewCableSegment,
  previewScalePoint,
  startCableSegment,
  selectIds,
  setPan,
  setViewport,
  setZoom,
  toggleSelection,
  useEditor,
} from "../state/editorStore";
import { loadDataUrlImage, preloadSymbolImages, symbolImage } from "./images";

type Box = { x: number; y: number; width: number; height: number };

function elementBox(el: OverlayElement): Box {
  if (isCable(el)) {
    const xs = el.points.map((p) => p.x);
    const ys = el.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    return { x: minX, y: minY, width: Math.max(1, Math.max(...xs) - minX), height: Math.max(1, Math.max(...ys) - minY) };
  }
  if (isText(el)) {
    return { x: el.x, y: el.y, width: Math.max(40, el.text.length * el.fontSize * 0.6), height: el.fontSize + 6 };
  }
  return { x: el.x, y: el.y, width: SYMBOL_SIZE * el.scale + 40, height: SYMBOL_SIZE * el.scale };
}

function intersects(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

const SYMBOL_HIT_ALPHA = 16;
const symbolHitMasks = new Map<string, Uint8Array>();
const symbolHitCanvases = new Map<string, HTMLCanvasElement>();

function symbolHitMask(image: HTMLImageElement): Uint8Array {
  const cached = symbolHitMasks.get(image.src);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = SYMBOL_SIZE;
  canvas.height = SYMBOL_SIZE;
  const ctx = canvas.getContext("2d");
  const mask = new Uint8Array(SYMBOL_SIZE * SYMBOL_SIZE);
  if (!ctx) return mask;
  ctx.drawImage(image, 0, 0, SYMBOL_SIZE, SYMBOL_SIZE);
  const pixels = ctx.getImageData(0, 0, SYMBOL_SIZE, SYMBOL_SIZE).data;
  const opaque = new Uint8Array(SYMBOL_SIZE * SYMBOL_SIZE);
  for (let i = 0; i < opaque.length; i++) opaque[i] = pixels[i * 4 + 3] >= SYMBOL_HIT_ALPHA ? 1 : 0;
  const dilated = new Uint8Array(SYMBOL_SIZE * SYMBOL_SIZE);
  for (let y = 0; y < SYMBOL_SIZE; y++) {
    for (let x = 0; x < SYMBOL_SIZE; x++) {
      let on = 0;
      for (let dy = -1; dy <= 1 && !on; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= SYMBOL_SIZE || ny >= SYMBOL_SIZE) continue;
          if (opaque[ny * SYMBOL_SIZE + nx]) {
            on = 1;
            break;
          }
        }
      }
      dilated[y * SYMBOL_SIZE + x] = on;
    }
  }
  const exterior = new Uint8Array(SYMBOL_SIZE * SYMBOL_SIZE);
  const stack: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= SYMBOL_SIZE || y >= SYMBOL_SIZE) return;
    const index = y * SYMBOL_SIZE + x;
    if (dilated[index] || exterior[index]) return;
    exterior[index] = 1;
    stack.push(index);
  };
  for (let x = 0; x < SYMBOL_SIZE; x++) {
    visit(x, 0);
    visit(x, SYMBOL_SIZE - 1);
  }
  for (let y = 0; y < SYMBOL_SIZE; y++) {
    visit(0, y);
    visit(SYMBOL_SIZE - 1, y);
  }
  while (stack.length) {
    const index = stack.pop()!;
    const x = index % SYMBOL_SIZE;
    const y = (index / SYMBOL_SIZE) | 0;
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  for (let i = 0; i < mask.length; i++) mask[i] = dilated[i] || !exterior[i] ? 1 : 0;
  symbolHitMasks.set(image.src, mask);
  return mask;
}

function drawSymbolHit(context: Konva.Context, shape: Konva.Shape) {
  const image = shape.getAttr("image") as HTMLImageElement | undefined;
  const colorKey = shape.colorKey;
  if (!image || !image.complete || !colorKey) {
    context.beginPath();
    context.rect(0, 0, shape.width(), shape.height());
    context.closePath();
    context.fillStrokeShape(shape);
    return;
  }
  const cacheKey = `${image.src}|${colorKey}`;
  let hitCanvas = symbolHitCanvases.get(cacheKey);
  if (!hitCanvas) {
    hitCanvas = document.createElement("canvas");
    hitCanvas.width = SYMBOL_SIZE;
    hitCanvas.height = SYMBOL_SIZE;
    const ctx = hitCanvas.getContext("2d");
    if (!ctx) return;
    const mask = symbolHitMask(image);
    const pixels = ctx.createImageData(SYMBOL_SIZE, SYMBOL_SIZE);
    const r = Number.parseInt(colorKey.slice(1, 3), 16);
    const g = Number.parseInt(colorKey.slice(3, 5), 16);
    const b = Number.parseInt(colorKey.slice(5, 7), 16);
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const offset = i * 4;
      pixels.data[offset] = r;
      pixels.data[offset + 1] = g;
      pixels.data[offset + 2] = b;
      pixels.data[offset + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    symbolHitCanvases.set(cacheKey, hitCanvas);
  }
  context.drawImage(hitCanvas, 0, 0, shape.width(), shape.height());
}

function hitsForegroundElement(stage: Konva.Stage | null, pointer: Point): boolean {
  const shape = stage?.getIntersection(pointer);
  if (!shape) return false;
  const type = shape.getAttr("epType");
  return type === "symbol" || type === "text" || type === "label" || shape.getClassName() === "Text";
}

export function StageCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const dragOrigin = useRef<Map<string, Point>>(new Map());
  const space = useRef(false);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);
  const [, setImagesReady] = useState(0);
  const [marquee, setMarquee] = useState<Box | null>(null);
  const [cableChoices, setCableChoices] = useState<{ ids: string[]; x: number; y: number; additive: boolean } | null>(null);
  const [panning, setPanning] = useState(false);
  const lastPointer = useRef<Point | null>(null);
  const marqueeStart = useRef<Point | null>(null);
  const drawingCable = useRef(false);

  const project = useEditor((s) => s.project);
  const backgroundDataUrl = useEditor((s) => s.backgroundDataUrl);
  const zoom = useEditor((s) => s.zoom);
  const pan = useEditor((s) => s.pan);
  const tool = useEditor((s) => s.tool);
  const selectedIds = useEditor((s) => s.selectedIds);
  const multiSelect = useEditor((s) => s.multiSelect);
  const showGrid = useEditor((s) => s.showGrid);
  const snap = useEditor((s) => s.snap);
  const cableDraft = useEditor((s) => s.cableDraft);
  const cableColor = useEditor((s) => s.cableColor);
  const cableWidth = useEditor((s) => s.cableWidth);
  const cableStyle = useEditor((s) => s.cableStyle);
  const scaleDraft = useEditor((s) => s.scaleDraft);
  const scalePreview = useEditor((s) => s.scalePreview);
  const scaleReference = useEditor((s) => s.project.scaleReference);
  const layers = project.layers;
  const hidden = useMemo(() => new Set(layers.filter((l) => !l.visible).map((l) => l.id)), [layers]);
  const locked = useMemo(() => new Set(layers.filter((l) => l.locked).map((l) => l.id)), [layers]);

  useEffect(() => {
    void preloadSymbolImages().then(() => setImagesReady((n) => n + 1));
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!backgroundDataUrl) {
      setBgImage(null);
      return;
    }
    setBgImage(null);
    void loadDataUrlImage(backgroundDataUrl).then((image) => {
      if (!cancelled) setBgImage(image);
    });
    return () => { cancelled = true; };
  }, [backgroundDataUrl]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setViewport(el.clientWidth, el.clientHeight);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space") space.current = true;
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") space.current = false;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  useEffect(() => {
    const onUp = (e: MouseEvent) => {
      if (e.button === 0) endCableStroke();
    };
    window.addEventListener("mouseup", onUp);
    return () => window.removeEventListener("mouseup", onUp);
  }, []);

  const visible = project.elements.filter((el) => !hidden.has(el.layerId) && (!isCable(el) || el.visible !== false));
  const editingCable = (el: OverlayElement) =>
    isCable(el) && selectedIds.includes(el.id) && !locked.has(el.layerId) && tool === "select";
  const visibleCables = visible.filter((el): el is CableRoute => isCable(el));
  const visibleObjects = visible.filter((el) => !isCable(el));
  const viewport = useEditor((s) => s.viewport);

  const gridLines = useMemo(() => {
    if (!showGrid) return [];
    const lines: number[][] = [];
    for (let x = 0; x <= project.canvas.width; x += GRID_SIZE * 5) {
      lines.push([x, 0, x, project.canvas.height]);
    }
    for (let y = 0; y <= project.canvas.height; y += GRID_SIZE * 5) {
      lines.push([0, y, project.canvas.width, y]);
    }
    return lines;
  }, [showGrid, project.canvas.height, project.canvas.width]);

  function toCanvas(evt: Konva.KonvaEventObject<MouseEvent>): Point {
    const stage = evt.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return { x: 0, y: 0 };
    return canvasPointFromScreen(pointer);
  }

  function onWheel(evt: Konva.KonvaEventObject<WheelEvent>) {
    evt.evt.preventDefault();
    const stage = evt.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const oldZoom = zoom;
    const next = evt.evt.deltaY > 0 ? oldZoom / 1.1 : oldZoom * 1.1;
    const clamped = Math.min(8, Math.max(0.1, next));
    const world = canvasPointFromScreen(pointer);
    setZoom(clamped);
    setPan({ x: pointer.x - world.x * clamped, y: pointer.y - world.y * clamped });
  }

  function endCableStroke() {
    if (!drawingCable.current) return;
    drawingCable.current = false;
    commitCableSegment();
  }

  function selectElement(id: string, shiftKey: boolean) {
    if (multiSelect) toggleSelection(id);
    else selectIds([id], shiftKey);
  }

  function selectableCables(): CableRoute[] {
    return visibleCables.filter((el) => !locked.has(el.layerId));
  }

  function onCablePointer(e: Konva.KonvaEventObject<MouseEvent>, kind: "click" | "context" | "dblclick") {
    e.cancelBubble = true;
    if (tool !== "select") return;
    const stage = e.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    if (hitsForegroundElement(stage, pointer)) return;
    const point = canvasPointFromScreen(pointer);
    const cables = selectableCables();
    const pick = pickCablesAtPoint(cables, point, zoom);
    if (kind === "dblclick") {
      if (!pick.closest || !selectedIds.includes(pick.closest.id)) return;
      const hit = findClosestCableSegment(
        cables.find((cable) => cable.id === pick.closest?.id)?.points ?? [],
        point,
      );
      if (hit) insertCablePoint(pick.closest.id, hit.index, hit.point);
      return;
    }
    const choices = kind === "context"
      ? cablesNearPoint(cables, point, zoom, CABLE_CHOICE_SCREEN_PX)
      : pick.nearby;
    const showMenu = choices.length > 1 && (kind === "context" || pick.ambiguous);
    if (!pick.closest && !showMenu) return;
    if (showMenu) {
      const host = wrapRef.current?.getBoundingClientRect();
      setCableChoices({
        ids: choices.map((hit) => hit.id),
        x: e.evt.clientX - (host?.left ?? 0),
        y: e.evt.clientY - (host?.top ?? 0),
        additive: e.evt.shiftKey || multiSelect,
      });
    } else if (kind === "click") {
      setCableChoices(null);
    }
    const targetId = pick.closest?.id ?? choices[0]?.id;
    if (!targetId) return;
    if (showMenu) selectIds([targetId], e.evt.shiftKey || multiSelect);
    else selectElement(targetId, e.evt.shiftKey);
  }

  useEffect(() => {
    if (!cableChoices) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setCableChoices(null);
    };
    const onPointer = (event: MouseEvent) => {
      if ((event.target as HTMLElement | null)?.closest?.(".cable-choices")) return;
      setCableChoices(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [cableChoices]);

  function onMouseDown(evt: Konva.KonvaEventObject<MouseEvent>) {
    const isPan = tool === "pan" || space.current || evt.evt.button === 1;
    if (isPan) {
      setPanning(true);
      lastPointer.current = { x: evt.evt.clientX, y: evt.evt.clientY };
      return;
    }
    if (tool === "cable" && evt.evt.button === 2) {
      evt.evt.preventDefault();
      drawingCable.current = false;
      finishCable();
      return;
    }
    if (evt.evt.button !== 0) return;
    if (tool === "cable") {
      if (evt.evt.ctrlKey && evt.target.getAttr("epType") === "symbol") {
        connectSymbolToCableDraft(evt.target.getAttr("epId"));
        return;
      }
      drawingCable.current = true;
      startCableSegment(toCanvas(evt));
      return;
    }
    if (tool === "scale") {
      clickScalePoint(toCanvas(evt));
      return;
    }
    const clickedStage = evt.target === evt.target.getStage() || evt.target.getClassName() === "Rect" && evt.target.name() === "bg";
    if (!clickedStage) return;
    if (tool === "select") {
      const start = toCanvas(evt);
      marqueeStart.current = start;
      setMarquee({ x: start.x, y: start.y, width: 0, height: 0 });
      if (!evt.evt.shiftKey && !multiSelect) clearSelection();
      return;
    }
    placeAt(toCanvas(evt));
  }

  function onMouseMove(evt: Konva.KonvaEventObject<MouseEvent>) {
    if (panning && lastPointer.current) {
      const dx = evt.evt.clientX - lastPointer.current.x;
      const dy = evt.evt.clientY - lastPointer.current.y;
      lastPointer.current = { x: evt.evt.clientX, y: evt.evt.clientY };
      setPan({ x: pan.x + dx, y: pan.y + dy });
      return;
    }
    if (tool === "cable" && cableDraft.length > 0) {
      if (drawingCable.current && (evt.evt.buttons & 1) === 0) {
        endCableStroke();
      }
      previewCableSegment(toCanvas(evt));
      return;
    }
    if (tool === "scale" && scaleDraft.length > 0) {
      previewScalePoint(toCanvas(evt));
    }
    if (marqueeStart.current) {
      const start = marqueeStart.current;
      const now = toCanvas(evt);
      setMarquee({
        x: Math.min(start.x, now.x),
        y: Math.min(start.y, now.y),
        width: Math.abs(now.x - start.x),
        height: Math.abs(now.y - start.y),
      });
    }
  }

  function onMouseUp(evt: Konva.KonvaEventObject<MouseEvent>) {
    endCableStroke();
    if (panning) {
      setPanning(false);
      lastPointer.current = null;
    }
    if (marqueeStart.current) {
      const start = marqueeStart.current;
      const end = toCanvas(evt);
      const box = {
        x: Math.min(start.x, end.x),
        y: Math.min(start.y, end.y),
        width: Math.abs(end.x - start.x),
        height: Math.abs(end.y - start.y),
      };
      if (box.width > 4 && box.height > 4) {
        const hits = visible
          .filter((el) => !locked.has(el.layerId) && intersects(box, elementBox(el)))
          .map((el) => el.id);
        selectIds(hits, evt.evt.shiftKey || multiSelect);
      }
      marqueeStart.current = null;
      setMarquee(null);
    }
  }

  function onContextMenu(evt: Konva.KonvaEventObject<PointerEvent>) {
    if (tool !== "cable") return;
    evt.evt.preventDefault();
    drawingCable.current = false;
    finishCable();
  }

  return (
    <div className="canvas-wrap" ref={wrapRef}>
      <div className="stage-host" data-testid="stage-host">
        <Stage
          ref={stageRef}
          width={viewport.width}
          height={viewport.height}
          scaleX={zoom}
          scaleY={zoom}
          x={pan.x}
          y={pan.y}
          onWheel={onWheel}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onContextMenu={onContextMenu}
          draggable={false}
        >
          <Layer>
            <Rect
              name="bg"
              x={0}
              y={0}
              width={project.canvas.width}
              height={project.canvas.height}
              fill="#f7f4ec"
            />
            {bgImage && (
              <KonvaImage image={bgImage} x={0} y={0} width={project.canvas.width} height={project.canvas.height} listening={false} />
            )}
            {gridLines.map((pts, i) => (
              <Line key={i} points={pts} stroke="#00000018" strokeWidth={1} listening={false} />
            ))}
            {visibleCables.map((el) => (
              <CableShape
                key={el.id}
                el={el}
                selected={selectedIds.includes(el.id)}
                locked={locked.has(el.layerId)}
                tool={tool}
                zoom={zoom}
                part="line"
                onCablePointer={onCablePointer}
                pickAt={(point) => pickCablesAtPoint(selectableCables(), point, zoom)}
                getLine={() => nodeRefs.current.get(el.id) as Konva.Line | undefined}
                onRef={(node) => {
                  if (node) nodeRefs.current.set(el.id, node);
                  else nodeRefs.current.delete(el.id);
                }}
              />
            ))}
            {visibleObjects.map((el) => {
              const isLocked = locked.has(el.layerId);
              if (isSymbol(el)) {
                const image = symbolImage(el.kind);
                const canMove = !isLocked && (tool === "select" || tool === "symbol");
                return (
                  <KonvaImage
                    key={el.id}
                    image={image}
                    x={el.x}
                    y={el.y}
                    width={SYMBOL_SIZE}
                    height={SYMBOL_SIZE}
                    rotation={el.rotation}
                    scaleX={el.scale}
                    scaleY={el.scale}
                    hitFunc={drawSymbolHit}
                    draggable={canMove}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      if (!canMove) return;
                      selectElement(el.id, e.evt.shiftKey);
                    }}
                    onDragStart={() => {
                      dragOrigin.current.set(el.id, { x: el.x, y: el.y });
                    }}
                    onDragEnd={(e) => {
                      const origin = dragOrigin.current.get(el.id) ?? { x: el.x, y: el.y };
                      const pos = snapCablePoint({ x: e.target.x(), y: e.target.y() });
                      commitMove([el.id], pos.x - origin.x, pos.y - origin.y);
                    }}
                    onTransformEnd={(e) => {
                      const node = e.target;
                      commitElementPatch(el.id, {
                        x: node.x(),
                        y: node.y(),
                        rotation: node.rotation(),
                        scale: node.scaleX(),
                      });
                    }}
                    ref={(node) => {
                      if (node) {
                        node.setAttr("epType", "symbol");
                        node.setAttr("epId", el.id);
                        nodeRefs.current.set(el.id, node);
                      } else nodeRefs.current.delete(el.id);
                    }}
                  />
                );
              }
              if (isText(el)) {
                return (
                  <Text
                    key={el.id}
                    text={el.text}
                    x={el.x}
                    y={el.y}
                    fontSize={el.fontSize}
                    fill="#111"
                    rotation={el.rotation}
                    scaleX={el.scale}
                    scaleY={el.scale}
                    draggable={tool === "select" && !isLocked}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      if (isLocked || tool !== "select") return;
                      selectElement(el.id, e.evt.shiftKey);
                    }}
                    onDragEnd={(e) => {
                      const pos = snapPoint({ x: e.target.x(), y: e.target.y() }, snap);
                      commitElementPatch(el.id, { x: pos.x, y: pos.y });
                    }}
                    ref={(node) => {
                      if (node) {
                        node.setAttr("epType", "text");
                        nodeRefs.current.set(el.id, node);
                      } else nodeRefs.current.delete(el.id);
                    }}
                  />
                );
              }
              return null;
            })}
            {visible.filter(isSymbol).map((el) => {
              const labelPos = symbolLabelPosition(el);
              const canMoveLabel = !locked.has(el.layerId) && (tool === "select" || tool === "symbol");
              return (
                <Text
                  key={`${el.id}-label`}
                  x={labelPos.x}
                  y={labelPos.y}
                  text={el.label}
                  fontSize={symbolLabelFontSize(el.scale, el.labelScale ?? 1)}
                  fill="#111"
                  draggable={canMoveLabel}
                  listening={canMoveLabel}
                  ref={(node) => {
                    if (node) {
                      node.setAttr("epType", "label");
                      node.setAttr("epId", el.id);
                    }
                  }}
                  onClick={(e) => {
                    e.cancelBubble = true;
                    if (!canMoveLabel) return;
                    selectElement(el.id, e.evt.shiftKey);
                  }}
                  onDragEnd={(e) => {
                    const offset = labelOffsetFromWorld(el, snapCablePoint({ x: e.target.x(), y: e.target.y() }));
                    const labelOffset = { x: Math.round(offset.x), y: Math.round(offset.y) };
                    e.target.position(symbolLabelPosition({ ...el, labelOffset }));
                    commitElementPatch(el.id, { labelOffset });
                  }}
                />
              );
            })}
            {cableDraft.length > 0 && (
              <Line
                points={polylineToFlat(cableDraft)}
                stroke={cableColor}
                strokeWidth={cableWidth}
                dash={cableDash(cableStyle)}
                lineCap="round"
                lineJoin="round"
                listening={false}
              />
            )}
            {tool === "scale" && scaleReference && scaleDraft.length === 0 && (
              <ScaleLine
                x1={scaleReference.x1}
                y1={scaleReference.y1}
                x2={scaleReference.x2}
                y2={scaleReference.y2}
                label={formatScaleLength(scaleReference.lengthM)}
              />
            )}
            {scaleDraft.length > 0 && (
              <ScaleLine
                x1={scaleDraft[0].x}
                y1={scaleDraft[0].y}
                x2={(scaleDraft[1] ?? scalePreview ?? scaleDraft[0]).x}
                y2={(scaleDraft[1] ?? scalePreview ?? scaleDraft[0]).y}
              />
            )}
            {visibleCables.filter(editingCable).map((el) => (
              <CableShape
                key={`${el.id}-handles`}
                el={el}
                selected
                locked={locked.has(el.layerId)}
                tool={tool}
                zoom={zoom}
                part="handles"
                onCablePointer={onCablePointer}
                pickAt={(point) => pickCablesAtPoint(selectableCables(), point, zoom)}
                getLine={() => nodeRefs.current.get(el.id) as Konva.Line | undefined}
                onRef={() => undefined}
              />
            ))}
            {marquee && (
              <Rect x={marquee.x} y={marquee.y} width={marquee.width} height={marquee.height} stroke="#3b82f6" dash={[4, 4]} fill="#3b82f622" listening={false} />
            )}
            {selectedIds
              .filter((id) => {
                const el = project.elements.find((item) => item.id === id);
                return Boolean(el && !isCable(el) && !locked.has(el.layerId) && (tool === "select" || tool === "symbol"));
              })
              .map((id) => (
                <SelectionBox key={id} nodeId={id} getNode={(nodeId) => nodeRefs.current.get(nodeId)} />
              ))}
          </Layer>
        </Stage>
        {cableChoices && (
          <div
            className="cable-choices"
            role="menu"
            aria-label="Wybierz przewód"
            onMouseDown={(event) => event.stopPropagation()}
            style={{
              left: Math.max(8, Math.min(cableChoices.x, Math.max(8, viewport.width - 248))),
              top: Math.max(8, cableChoices.y),
              transform: cableChoices.y > viewport.height * 0.55 ? "translateY(calc(-100% - 8px))" : undefined,
            }}
          >
            <p>Wybierz przewód</p>
            {cableChoices.ids.map((id) => {
              const cable = project.elements.find((item) => item.id === id);
              if (!cable || !isCable(cable)) return null;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  className={selectedIds.includes(id) ? "active" : ""}
                  onClick={() => {
                    selectIds([id], cableChoices.additive);
                    setCableChoices(null);
                  }}
                >
                  <span className="swatch" style={{ background: cable.color }} />
                  {cable.name}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {!backgroundDataUrl && (
        <div className="empty-hint">
          Importuj rzut JPG/PNG/PDF albo wczytaj projekt przykładowy,
          <br />a następnie umieść symbole z lewego panelu.
        </div>
      )}
    </div>
  );
}

function SelectionBox({
  nodeId,
  getNode,
}: {
  nodeId: string;
  getNode: (id: string) => Konva.Node | undefined;
}) {
  const ref = useRef<Konva.Transformer>(null);
  useEffect(() => {
    const tr = ref.current;
    if (!tr) return;
    const node = getNode(nodeId);
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  });
  return (
    <Transformer
      ref={ref}
      rotateEnabled
      rotationSnaps={[0, 90, 180, 270]}
      rotationSnapTolerance={46}
      boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
    />
  );
}

function ScaleLine({
  x1,
  y1,
  x2,
  y2,
  label,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
}) {
  return (
    <>
      <Line points={[x1, y1, x2, y2]} stroke="#c2410c" strokeWidth={2} dash={[8, 4]} listening={false} />
      <Circle x={x1} y={y1} radius={4} fill="#c2410c" listening={false} />
      <Circle x={x2} y={y2} radius={4} fill="#c2410c" listening={false} />
      {label && (
        <Text
          x={(x1 + x2) / 2 + 6}
          y={(y1 + y2) / 2 - 14}
          text={label}
          fill="#c2410c"
          fontSize={13}
          listening={false}
        />
      )}
    </>
  );
}

function CableShape({
  el,
  selected,
  locked,
  tool,
  zoom,
  part,
  onCablePointer,
  pickAt,
  getLine,
  onRef,
}: {
  el: Extract<OverlayElement, { type: "cable" }>;
  selected: boolean;
  locked: boolean;
  tool: string;
  zoom: number;
  part: "line" | "handles";
  onCablePointer: (e: Konva.KonvaEventObject<MouseEvent>, kind: "click" | "context" | "dblclick") => void;
  pickAt: (point: Point) => { closest: { id: string } | null; ambiguous: boolean };
  getLine: () => Konva.Line | undefined;
  onRef: (node: Konva.Line | null) => void;
}) {
  const [editPoints, setEditPoints] = useState<Point[] | null>(null);
  const editPointsRef = useRef<Point[] | null>(null);
  const dragged = useRef(false);
  const points = editPoints ?? el.points;
  const canEdit = selected && !locked && tool === "select";

  function previewLine(next: Point[]) {
    const line = getLine();
    line?.points(polylineToFlat(next));
    line?.getLayer()?.batchDraw();
  }

  if (part === "line") {
    return (
      <Line
        ref={(node) => {
          if (node) node.setAttr("epType", "cable");
          onRef(node);
        }}
        points={polylineToFlat(el.points)}
        stroke={el.color}
        strokeWidth={el.width}
        dash={cableDash(el.style)}
        hitStrokeWidth={cableHitStrokeWidth(el.width, zoom)}
        lineCap="round"
        lineJoin="round"
        onClick={(e) => {
          e.cancelBubble = true;
          if (tool !== "select") return;
          onCablePointer(e, "click");
        }}
        onDblClick={(e) => {
          e.cancelBubble = true;
          if (tool !== "select") return;
          onCablePointer(e, "dblclick");
        }}
        onContextMenu={tool === "select" ? (e) => {
          e.cancelBubble = true;
          e.evt.preventDefault();
          onCablePointer(e, "context");
        } : undefined}
      />
    );
  }

  return (
    <>
      {canEdit &&
        points.map((point, index) => (
          <Circle
            key={`v-${index}`}
            x={point.x}
            y={point.y}
            radius={6}
            fill="#fff"
            stroke={el.color}
            draggable
            onDragMove={(e) => {
              dragged.current = true;
              const pos = snapCablePoint({ x: e.target.x(), y: e.target.y() });
              e.target.position(pos);
              const base = editPointsRef.current ?? el.points;
              const next = base.map((item, i) => (i === index ? pos : item));
              editPointsRef.current = next;
              setEditPoints(next);
              previewLine(next);
            }}
            onDragEnd={() => {
              const next = editPointsRef.current;
              if (next) commitCablePoints(el.id, next);
              editPointsRef.current = null;
              setEditPoints(null);
            }}
            onClick={(e) => {
              e.cancelBubble = true;
              if (dragged.current) {
                dragged.current = false;
                return;
              }
              if (tool !== "select") return;
              onCablePointer(e, "click");
            }}
            onContextMenu={(e) => {
              e.cancelBubble = true;
              e.evt.preventDefault();
              if (tool !== "select") return;
              onCablePointer(e, "context");
            }}
          />
        ))}
      {canEdit &&
        el.points.slice(0, -1).map((point, index) => {
          const mid = segmentMidpoint(point, el.points[index + 1]);
          return (
            <Circle
              key={`m-${index}`}
              x={mid.x}
              y={mid.y}
              radius={4}
              fill="#fff"
              stroke={el.color}
              opacity={0.85}
              draggable
              onDragMove={(e) => {
                dragged.current = true;
                const candidate = snapCablePoint({ x: e.target.x(), y: e.target.y() });
                e.target.position(candidate);
                previewLine([...el.points.slice(0, index + 1), candidate, ...el.points.slice(index + 1)]);
              }}
              onDragEnd={(e) => {
                insertCablePoint(el.id, index, snapCablePoint({ x: e.target.x(), y: e.target.y() }));
                dragged.current = true;
              }}
              onClick={(e) => {
                e.cancelBubble = true;
                if (dragged.current) {
                  dragged.current = false;
                  return;
                }
                const pointer = e.target.getStage()?.getPointerPosition();
                if (!pointer) return;
                const pick = pickAt(canvasPointFromScreen(pointer));
                if (pick.ambiguous || pick.closest?.id !== el.id) {
                  onCablePointer(e, "click");
                  return;
                }
                insertCablePoint(el.id, index, mid);
              }}
              onContextMenu={(e) => {
                e.cancelBubble = true;
                e.evt.preventDefault();
                if (tool !== "select") return;
                onCablePointer(e, "context");
              }}
            />
          );
        })}
    </>
  );
}
