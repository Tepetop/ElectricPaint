import type { DeviceItem } from './types';
import { ABB_MODELS } from './models/abb';
import { EATON_MODELS } from './models/eaton';
import { ETI_MODELS } from './models/eti';
import { HAGER_MODELS } from './models/hager';
import type { DeviceModel, Manufacturer, ModelSpecs } from './models/helpers';
import { LEGRAND_MODELS } from './models/legrand';
import { PAWBOL_MODELS } from './models/pawbol';
import { PHOENIX_MODELS } from './models/phoenix';
import { SCHNEIDER_MODELS } from './models/schneider';

export type { DeviceModel, Manufacturer, ModelSpecs };

export const MODELS: DeviceModel[] = [
  ...HAGER_MODELS,
  ...SCHNEIDER_MODELS,
  ...EATON_MODELS,
  ...LEGRAND_MODELS,
  ...ABB_MODELS,
  ...ETI_MODELS,
  ...PAWBOL_MODELS,
  ...PHOENIX_MODELS,
];

const MODEL_MAP = new Map<string, DeviceModel>(
  MODELS.map((model) => [model.specs.modelId, model]),
);

export function findModel(modelId?: string): DeviceModel | undefined {
  return modelId ? MODEL_MAP.get(modelId) : undefined;
}

const OPTIONAL_UPGRADE_KEYS = new Set<keyof ModelSpecs>(['breakingCapacityKa']);

// Keep a manually edited or older project usable without mislabelling its components.
export function checkModel(device: DeviceItem): DeviceItem {
  if (device.modelId === undefined) return device;
  const model = findModel(device.modelId);
  if (
    model &&
    Object.entries(model.specs).every(([key, value]) => {
      const actual = device[key as keyof ModelSpecs];
      if (actual === value) return true;
      if (actual === undefined && OPTIONAL_UPGRADE_KEYS.has(key as keyof ModelSpecs)) {
        return true;
      }
      return false;
    })
  ) {
    return device;
  }
  return { ...device, modelId: undefined };
}
