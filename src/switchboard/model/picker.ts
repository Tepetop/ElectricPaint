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

export function filterPickerItems(items: PickerItem[], filters: PickerFilters): PickerItem[] {
  const tokens = filters.query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  return items.filter((item) => {
    if (filters.kind !== "all" && item.kind !== filters.kind) return false;
    if (filters.manufacturer && item.manufacturer !== filters.manufacturer) return false;
    return tokens.every((token) => item.searchText.includes(token));
  });
}
