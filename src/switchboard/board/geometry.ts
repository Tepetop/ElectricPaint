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
