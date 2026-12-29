import { useMemo, useState } from "react";
import { DeviceSymbol } from "../board/DeviceSymbol";
import { DEVICE_HEIGHT_MM, MODULE_MM } from "../board/geometry";
import { DARK_THEME } from "../board/theme";
import { deviceParamSummary, kindMeta } from "../model/catalog";
import { findModel, MODELS, type DeviceModel } from "../model/models";
import type { DeviceItem } from "../model/types";

interface ModelPickerProps {
  device: DeviceItem;
  canFit: (width: number) => boolean;
  onChange: (modelId?: string) => void;
}

function groupLabelForModel(model: DeviceModel): string {
  const { specs, series } = model;
  if (specs.kind === "mcb") return `${specs.poles ?? ""}P · ${specs.curve ?? ""} (${series || "MCB"})`;
  if (specs.kind === "rcd") return `${specs.poles ?? ""}P · typ ${specs.rcdType ?? ""} · ${specs.sensitivityMa ?? ""}mA`;
  if (specs.kind === "rcbo") return `${specs.poles ?? ""}P ${specs.widthModules}M · typ ${specs.rcdType ?? ""}`;
  if (specs.kind === "switch") return `${specs.poles ?? ""}P · ${series || "FR"}`;
  if (specs.kind === "spd") return `Klasa ${specs.spdClass ?? ""}`;
  return series || kindMeta(specs.kind).label;
}

export function ModelPicker({ device, canFit, onChange }: ModelPickerProps) {
  const active = findModel(device.modelId);
  const models = useMemo(
    () => MODELS.filter((m) => m.specs.kind === device.kind),
    [device.kind],
  );
  const manufacturers = useMemo(
    () => [...new Set(models.map((m) => m.manufacturer))].sort((a, b) => a.localeCompare(b, "pl")),
    [models],
  );
  const defaultBrand = active?.manufacturer
    ?? (manufacturers.includes("Schneider Electric") ? "Schneider Electric" : manufacturers[0] ?? "");
  const [manufacturer, setManufacturer] = useState<string>(defaultBrand);
  const [filter, setFilter] = useState("");
  const summary = deviceParamSummary(device);

  const brandModels = useMemo(
    () => models.filter((m) => m.manufacturer === manufacturer),
    [models, manufacturer],
  );

  const filteredModels = useMemo(() => {
    const tokens = filter.trim().toLowerCase().split(/[\s,]+/).filter(Boolean);
    if (tokens.length === 0) return brandModels;
    return brandModels.filter((m) => {
      if (m.specs.modelId === device.modelId) return true;
      const haystack = `${m.specs.modelId} ${m.series} ${deviceParamSummary(m.specs)} ${m.specs.widthModules}m`.toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [brandModels, filter, device.modelId]);

  const grouped = useMemo(() => {
    const groups = new Map<string, DeviceModel[]>();
    for (const m of filteredModels) {
      const key = groupLabelForModel(m);
      const list = groups.get(key) ?? [];
      list.push(m);
      groups.set(key, list);
    }
    return [...groups.entries()];
  }, [filteredModels]);

  if (!models.length) return <p className="legend">{summary}</p>;

  const shortPrefixLen = kindMeta(device.kind).shortLabel.length;

  return (
    <>
      <label className="field">
        Producent
        <select value={manufacturer} onChange={(e) => {
          setManufacturer(e.target.value);
          setFilter("");
          if (!e.target.value && active) onChange(undefined);
        }}>
          <option value="">Bez producenta</option>
          {manufacturers.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      {manufacturer && brandModels.length > 15 && (
        <label className="field">
          Filtruj model
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="np. B16, 3P, 300mA, 1M"
            aria-label="Filtruj model"
          />
        </label>
      )}
      {manufacturer && (
        <label className="field">
          Model
          <select
            value={manufacturer === active?.manufacturer ? device.modelId : ""}
            onChange={(e) => onChange(e.target.value)}
          >
            <option disabled value="">Wybierz model</option>
            {grouped.length > 1
              ? grouped.map(([groupLabel, groupModels]) => (
                  <optgroup key={groupLabel} label={groupLabel}>
                    {groupModels.map(({ specs }) => {
                      const disabled = !canFit(specs.widthModules);
                      const details = deviceParamSummary(specs).slice(shortPrefixLen).trim();
                      return (
                        <option key={specs.modelId} value={specs.modelId} disabled={disabled}>
                          {specs.modelId} · {details}{disabled ? " (brak miejsca)" : ""}
                        </option>
                      );
                    })}
                  </optgroup>
                ))
              : filteredModels.map(({ specs }) => {
                  const disabled = !canFit(specs.widthModules);
                  const details = deviceParamSummary(specs).slice(shortPrefixLen).trim();
                  return (
                    <option key={specs.modelId} value={specs.modelId} disabled={disabled}>
                      {specs.modelId} · {details}{disabled ? " (brak miejsca)" : ""}
                    </option>
                  );
                })}
          </select>
        </label>
      )}
      <div className="sb-model-preview">
        <svg aria-hidden="true" viewBox={`0 0 ${device.widthModules * MODULE_MM} ${DEVICE_HEIGHT_MM}`}>
          <DeviceSymbol device={device} theme={DARK_THEME} />
        </svg>
        <div>
          <strong>{device.modelId ?? "Bez producenta"}</strong>
          {active?.series && <span>{active.series}</span>}
          <span>{summary}</span>
          <span>{device.widthModules} M</span>
        </div>
      </div>
    </>
  );
}
