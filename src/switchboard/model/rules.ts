import type { BoardProject, CircuitNumber, DeviceItem } from './types';

export function deviceEnd(d: DeviceItem): number {
  return d.startModule + d.widthModules;
}

export function overlaps(a: DeviceItem, b: DeviceItem): boolean {
  if (a.row !== b.row) return false;
  return a.startModule < deviceEnd(b) && b.startModule < deviceEnd(a);
}

export function fitsOnRail(d: DeviceItem, modulesPerRow: number): boolean {
  return (
    d.startModule >= 0 &&
    d.widthModules >= 1 &&
    d.row >= 0 &&
    deviceEnd(d) <= modulesPerRow
  );
}

export function canPlace(
  project: BoardProject,
  candidate: DeviceItem,
  ignoreId?: string,
): boolean {
  if (candidate.row < 0 || candidate.row >= project.rows) return false;
  if (!fitsOnRail(candidate, project.modulesPerRow)) return false;
  return !project.devices.some(
    (d) => d.id !== ignoreId && d.id !== candidate.id && overlaps(d, candidate),
  );
}

/** Find leftmost free slot for a device of given width, scanning rows top-to-bottom. */
export function findFirstFreeSlot(
  project: BoardProject,
  widthModules: number,
  preferRow?: number,
): { row: number; startModule: number } | null {
  const rows =
    preferRow !== undefined
      ? [preferRow, ...Array.from({ length: project.rows }, (_, i) => i).filter((i) => i !== preferRow)]
      : Array.from({ length: project.rows }, (_, i) => i);

  for (const row of rows) {
    for (let start = 0; start <= project.modulesPerRow - widthModules; start++) {
      const probe: DeviceItem = {
        id: '__probe__',
        kind: 'blank',
        row,
        startModule: start,
        widthModules,
        label: '',
      };
      if (canPlace(project, probe)) return { row, startModule: start };
    }
  }
  return null;
}

/** Devices that would fall outside the new enclosure size. */
export function devicesOutOfBounds(
  project: BoardProject,
  nextRows: number,
  nextModules: number,
): DeviceItem[] {
  return project.devices.filter(
    (d) => d.row >= nextRows || deviceEnd(d) > nextModules,
  );
}

/**
 * Try to keep a resized device on the rail by shifting left if needed.
 * Returns null if impossible without collision.
 */
export function placeWithNewWidth(
  project: BoardProject,
  device: DeviceItem,
  newWidth: number,
): DeviceItem | null {
  if (newWidth < 1) return null;
  let start = device.startModule;
  if (start + newWidth > project.modulesPerRow) {
    start = project.modulesPerRow - newWidth;
  }
  if (start < 0) return null;

  const tryAt = (s: number): DeviceItem | null => {
    const next = { ...device, startModule: s, widthModules: newWidth };
    return canPlace(project, next, device.id) ? next : null;
  };

  const direct = tryAt(start);
  if (direct) return direct;

  // walk left looking for free space
  for (let s = start - 1; s >= 0; s--) {
    const hit = tryAt(s);
    if (hit) return hit;
  }
  return null;
}

/** Number circuits left-to-right, top-to-bottom; skip blanks. */
export function numberCircuits(project: BoardProject): CircuitNumber[] {
  const sorted = [...project.devices]
    .filter((d) => d.kind !== 'blank')
    .sort((a, b) => a.row - b.row || a.startModule - b.startModule);

  return sorted.map((d, i) => ({ deviceId: d.id, number: i + 1 }));
}

export function circuitMap(project: BoardProject): Map<string, number> {
  return new Map(numberCircuits(project).map((c) => [c.deviceId, c.number]));
}

export function truncateLabel(label: string, max = 18): string {
  const t = label.trim();
  if (t.length <= max) return t;
  return t.slice(0, max - 1) + '…';
}
