import { KIND_META } from './catalog';
import { checkModel } from './models';
import { canPlace, overlaps } from './rules';
import type { BoardProject, DeviceItem, DeviceKind, SupplySystem } from './types';
import {
  MAX_MODULES,
  MAX_ROWS,
  MIN_MODULES,
  MIN_ROWS,
} from './types';
import { emptyProject } from './catalog';

export const STORAGE_KEY = 'rgplanner.project.v1';

const KINDS = new Set(KIND_META.map((k) => k.kind));

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isDeviceKind(v: unknown): v is DeviceKind {
  return typeof v === 'string' && KINDS.has(v as DeviceKind);
}

function validateDevice(raw: unknown, index: number): DeviceItem {
  if (!isObject(raw)) throw new Error(`Aparat #${index}: oczekiwano obiektu`);
  if (typeof raw.id !== 'string' || !raw.id) throw new Error(`Aparat #${index}: brak id`);
  if (!isDeviceKind(raw.kind)) throw new Error(`Aparat ${raw.id}: nieznany kind`);
  if (typeof raw.row !== 'number' || !Number.isInteger(raw.row) || raw.row < 0) {
    throw new Error(`Aparat ${raw.id}: zły rząd`);
  }
  if (typeof raw.startModule !== 'number' || !Number.isInteger(raw.startModule) || raw.startModule < 0) {
    throw new Error(`Aparat ${raw.id}: zły startModule`);
  }
  if (typeof raw.widthModules !== 'number' || !Number.isInteger(raw.widthModules) || raw.widthModules < 1) {
    throw new Error(`Aparat ${raw.id}: zła szerokość`);
  }
  if (typeof raw.label !== 'string') throw new Error(`Aparat ${raw.id}: label musi być stringiem`);

  return checkModel(raw as unknown as DeviceItem);
}

export function validateProject(raw: unknown): BoardProject {
  if (!isObject(raw)) throw new Error('Plik nie jest obiektem JSON');
  if (raw.schemaVersion !== 1) throw new Error('Nieobsługiwana wersja schemaVersion (oczekiwano 1)');
  if (typeof raw.name !== 'string') throw new Error('Brak nazwy projektu');
  if (raw.supply !== '1F' && raw.supply !== '3F') throw new Error('supply musi być 1F lub 3F');
  if (typeof raw.rows !== 'number' || raw.rows < MIN_ROWS || raw.rows > MAX_ROWS) {
    throw new Error(`rows musi być w zakresie ${MIN_ROWS}–${MAX_ROWS}`);
  }
  if (
    typeof raw.modulesPerRow !== 'number' ||
    raw.modulesPerRow < MIN_MODULES ||
    raw.modulesPerRow > MAX_MODULES
  ) {
    throw new Error(`modulesPerRow musi być w zakresie ${MIN_MODULES}–${MAX_MODULES}`);
  }
  if (typeof raw.showLegend !== 'boolean') throw new Error('showLegend musi być boolean');
  if (!Array.isArray(raw.devices)) throw new Error('devices musi być tablicą');

  const devices = raw.devices.map(validateDevice);
  const ids = new Set<string>();
  for (const d of devices) {
    if (ids.has(d.id)) throw new Error(`Zduplikowane id aparatu: ${d.id}`);
    ids.add(d.id);
  }

  const project: BoardProject = {
    schemaVersion: 1,
    name: raw.name,
    supply: raw.supply as SupplySystem,
    rows: raw.rows,
    modulesPerRow: raw.modulesPerRow,
    showLegend: raw.showLegend,
    devices,
  };

  for (const d of devices) {
    if (!canPlace(project, d, d.id)) {
      throw new Error(`Aparat ${d.id} wychodzi poza szynę lub koliduje`);
    }
  }

  // pairwise overlap double-check (canPlace ignores self but peer overlap already covered)
  for (let i = 0; i < devices.length; i++) {
    for (let j = i + 1; j < devices.length; j++) {
      if (overlaps(devices[i]!, devices[j]!)) {
        throw new Error(`Kolizja aparatów ${devices[i]!.id} i ${devices[j]!.id}`);
      }
    }
  }

  return project;
}

export function loadFromStorage(): BoardProject | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return validateProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveToStorage(project: BoardProject): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
}

export function clearStorage(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function downloadJson(project: BoardProject): void {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${sanitizeFilename(project.name || 'rozdzielnica')}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^\wąćęłńóśźżĄĆĘŁŃÓŚŹŻ\- ]+/gi, '_').trim() || 'rozdzielnica';
}

export async function readJsonFile(file: File): Promise<BoardProject> {
  const text = await file.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Nieprawidłowy JSON');
  }
  return validateProject(parsed);
}

export function bootProject(): BoardProject {
  return loadFromStorage() ?? emptyProject();
}
