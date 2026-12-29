import { createDevice, deviceParamSummary, KIND_META, kindMeta } from "./catalog";
import { MODELS } from "./models";
import type { DeviceItem, DeviceKind, SupplySystem } from "./types";

export const PICKER_PAGE_SIZE = 10;

export type PickerItem = {
  key: string;
  kind: DeviceKind;
  modelId?: string;
  manufacturer?: string;
  series: string;
  title: string;
  summary: string;
  searchText: string;
  device: DeviceItem;
};

export type PickerFilters = {
  kind: DeviceKind | "all";
  manufacturer: string;
  query: string;
  poles?: number | null;
  currentA?: number | null;
};

function itemFromDevice(
  device: DeviceItem,
  extra: { key: string; manufacturer?: string; series: string; title: string },
): PickerItem {
  const meta = kindMeta(device.kind);
  const summary = deviceParamSummary(device);
  const searchText = [
    extra.title,
    extra.manufacturer ?? "",
    extra.series,
    device.modelId ?? "",
    meta.label,
    meta.shortLabel,
    summary,
    `${device.widthModules}m`,
    device.socketType === "F" ? "schuko" : device.socketType === "E" ? "bolec" : "",
  ].join(" ").toLowerCase();
  return {
    key: extra.key,
    kind: device.kind,
    modelId: device.modelId,
    manufacturer: extra.manufacturer,
    series: extra.series,
    title: extra.title,
    summary,
    searchText,
    device,
  };
}

export function catalogPickerItems(supply: SupplySystem): PickerItem[] {
  const kindOrder = new Map(KIND_META.map((meta, index) => [meta.kind, index]));
  const models = MODELS.map((model) => {
    const device = createDevice(model.specs.kind, supply, 0, 0, model.specs.modelId, model.specs.modelId);
    return itemFromDevice(device, {
      key: model.specs.modelId,
      manufacturer: model.manufacturer,
      series: model.series,
      title: model.specs.modelId,
    });
  });
  const extras = (["blank", "custom"] as const).map((kind) => {
    const device = createDevice(kind, supply, 0, 0, kind);
    const meta = kindMeta(kind);
    return itemFromDevice(device, {
      key: kind,
      series: "",
      title: meta.label,
    });
  });
  return [...models, ...extras].sort((a, b) => {
    const kindDiff = (kindOrder.get(a.kind) ?? 0) - (kindOrder.get(b.kind) ?? 0);
    if (kindDiff) return kindDiff;
    const manufacturerDiff = (a.manufacturer ?? "").localeCompare(b.manufacturer ?? "", "pl");
    if (manufacturerDiff) return manufacturerDiff;
    return a.title.localeCompare(b.title, "pl");
  });
}

export function pickerManufacturers(items: PickerItem[], kind: DeviceKind | "all"): string[] {
  const names = new Set<string>();
  for (const item of items) {
    if (kind !== "all" && item.kind !== kind) continue;
    if (item.manufacturer) names.add(item.manufacturer);
  }
  return [...names].sort((a, b) => a.localeCompare(b, "pl"));
}

export function pickerPoles(
  items: PickerItem[],
  kind: DeviceKind | "all",
  manufacturer: string,
): number[] {
  const values = new Set<number>();
  for (const item of items) {
    if (kind !== "all" && item.kind !== kind) continue;
    if (manufacturer && item.manufacturer !== manufacturer) continue;
    if (item.device.poles !== undefined) values.add(item.device.poles);
  }
  return [...values].sort((a, b) => a - b);
}

export function pickerCurrents(
  items: PickerItem[],
  kind: DeviceKind | "all",
  manufacturer: string,
  poles: number | null,
): number[] {
  const values = new Set<number>();
  for (const item of items) {
    if (kind !== "all" && item.kind !== kind) continue;
    if (manufacturer && item.manufacturer !== manufacturer) continue;
    if (poles !== null && item.device.poles !== poles) continue;
    if (item.device.currentA !== undefined) values.add(item.device.currentA);
  }
  return [...values].sort((a, b) => a - b);
}

export function filterPickerItems(items: PickerItem[], filters: PickerFilters): PickerItem[] {
  const tokens = filters.query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  return items.filter((item) => {
    if (filters.kind !== "all" && item.kind !== filters.kind) return false;
    if (filters.manufacturer && item.manufacturer !== filters.manufacturer) return false;
    if (filters.poles != null && item.device.poles !== filters.poles) return false;
    if (filters.currentA != null && item.device.currentA !== filters.currentA) return false;
    return tokens.every((token) => item.searchText.includes(token));
  });
}
