import type { BoardProject } from '../model/types';

export const MODULE_MM = 17.5;
export const DEVICE_HEIGHT_MM = 85;
export const RAIL_HEIGHT_MM = 7;
export const LABEL_STRIP_MM = 12;
export const ROW_GAP_MM = 18;
export const ENCLOSURE_PAD_MM = 12;
export const LEGEND_ROW_MM = 6;
export const LEGEND_GAP_MM = 8;
export const LEGEND_HEADER_MM = 8;
export const PX_PER_MM = 2.4;
export const MIN_BOARD_SCALE = 0.35;
export const MAX_BOARD_SCALE = 3;
const FIT_MARGIN = 0.96;

export type BoardPoint = { x: number; y: number };
export type BoardSize = { width: number; height: number };

export interface BoardLayout {
  enclosureWidthMm: number;
  enclosureHeightMm: number;
  totalWidthMm: number;
  totalHeightMm: number;
  railY: (row: number) => number;
  labelY: (row: number) => number;
  deviceY: (row: number) => number;
  moduleX: (moduleIndex: number) => number;
  legendStartY: number;
}

export function computeLayout(project: BoardProject): BoardLayout {
  const enclosureWidthMm =
    ENCLOSURE_PAD_MM * 2 + project.modulesPerRow * MODULE_MM;
  const rowPitch = LABEL_STRIP_MM + DEVICE_HEIGHT_MM + ROW_GAP_MM;
  const enclosureHeightMm =
    ENCLOSURE_PAD_MM * 2 +
    project.rows * (LABEL_STRIP_MM + DEVICE_HEIGHT_MM) +
    Math.max(0, project.rows - 1) * ROW_GAP_MM;

  const circuitCount = project.devices.filter((d) => d.kind !== 'blank').length;
  const legendRows = project.showLegend ? Math.max(1, circuitCount) : 0;
  const legendBlock =
    project.showLegend
      ? LEGEND_GAP_MM + LEGEND_HEADER_MM + (legendRows + 1) * LEGEND_ROW_MM
      : 0;

  const railY = (row: number) =>
    ENCLOSURE_PAD_MM +
    row * rowPitch +
    LABEL_STRIP_MM +
    DEVICE_HEIGHT_MM / 2 -
    RAIL_HEIGHT_MM / 2;

  const labelY = (row: number) => ENCLOSURE_PAD_MM + row * rowPitch;
  const deviceY = (row: number) => ENCLOSURE_PAD_MM + row * rowPitch + LABEL_STRIP_MM;
  const moduleX = (moduleIndex: number) => ENCLOSURE_PAD_MM + moduleIndex * MODULE_MM;

  return {
    enclosureWidthMm,
    enclosureHeightMm,
    totalWidthMm: enclosureWidthMm,
    totalHeightMm: enclosureHeightMm + legendBlock,
    railY,
    labelY,
    deviceY,
    moduleX,
    legendStartY: enclosureHeightMm + LEGEND_GAP_MM,
  };
}

export function clampBoardScale(scale: number): number {
  return Math.min(MAX_BOARD_SCALE, Math.max(MIN_BOARD_SCALE, scale));
}

export function boardSizePx(project: BoardProject): BoardSize {
  const layout = computeLayout(project);
  return {
    width: layout.totalWidthMm * PX_PER_MM,
    height: layout.totalHeightMm * PX_PER_MM,
  };
}

export function fitBoardView(
  viewport: BoardSize,
  board: BoardSize,
): { scale: number; pan: BoardPoint } | null {
  if (viewport.width < 10 || viewport.height < 10 || board.width <= 0 || board.height <= 0) {
    return null;
  }
  const scale = clampBoardScale(
    Math.min(viewport.width / board.width, viewport.height / board.height) * FIT_MARGIN,
  );
  return {
    scale,
    pan: {
      x: (viewport.width - board.width * scale) / 2,
      y: (viewport.height - board.height * scale) / 2,
    },
  };
}

export function zoomAtPoint(
  pan: BoardPoint,
  scale: number,
  nextScale: number,
  point: BoardPoint,
): BoardPoint {
  const worldX = (point.x - pan.x) / scale;
  const worldY = (point.y - pan.y) / scale;
  return {
    x: point.x - worldX * nextScale,
    y: point.y - worldY * nextScale,
  };
}

export function clientToBoardMm(
  clientX: number,
  clientY: number,
  svg: SVGSVGElement,
  panX: number,
  panY: number,
  scale: number,
): { xMm: number; yMm: number } {
  const rect = svg.getBoundingClientRect();
  const xPx = clientX - rect.left;
  const yPx = clientY - rect.top;
  return {
    xMm: (xPx - panX) / (PX_PER_MM * scale),
    yMm: (yPx - panY) / (PX_PER_MM * scale),
  };
}

export function hitTestSlot(
  project: BoardProject,
  layout: BoardLayout,
  xMm: number,
  yMm: number,
  widthModules: number,
): { row: number; startModule: number } | null {
  const localX = xMm - ENCLOSURE_PAD_MM;
  if (localX < 0 || localX > project.modulesPerRow * MODULE_MM) return null;
  for (let row = 0; row < project.rows; row++) {
    const top = layout.labelY(row);
    const bottom = layout.deviceY(row) + DEVICE_HEIGHT_MM + ROW_GAP_MM / 2;
    if (yMm < top || yMm > bottom) continue;

    // snap so pointer is near center of device
    const centerModule = localX / MODULE_MM;
    let start = Math.round(centerModule - widthModules / 2);
    start = Math.max(0, Math.min(project.modulesPerRow - widthModules, start));
    if (start + widthModules > project.modulesPerRow) return null;
    return { row, startModule: start };
  }
  return null;
}

export function hitTestEmptyModule(
  project: BoardProject,
  layout: BoardLayout,
  xMm: number,
  yMm: number,
): { row: number; startModule: number } | null {
  const localX = xMm - ENCLOSURE_PAD_MM;
  if (localX < 0 || localX >= project.modulesPerRow * MODULE_MM) return null;
  const startModule = Math.floor(localX / MODULE_MM);
  if (startModule < 0 || startModule >= project.modulesPerRow) return null;

  for (let row = 0; row < project.rows; row++) {
    const top = layout.labelY(row);
    const bottom = layout.deviceY(row) + DEVICE_HEIGHT_MM + ROW_GAP_MM / 2;
    if (yMm < top || yMm > bottom) continue;
    const occupied = project.devices.some(
      (d) => d.row === row && startModule >= d.startModule && startModule < d.startModule + d.widthModules,
    );
    return occupied ? null : { row, startModule };
  }
  return null;
}
