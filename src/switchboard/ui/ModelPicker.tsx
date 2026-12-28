import { useState } from "react";
import { DeviceSymbol } from "../board/DeviceSymbol";
import { DEVICE_HEIGHT_MM, MODULE_MM } from "../board/geometry";
import { DARK_THEME } from "../board/theme";
import { deviceParamSummary, kindMeta } from "../model/catalog";
import { findModel, MODELS } from "../model/models";
import type { DeviceItem } from "../model/types";

interface ModelPickerProps {
  device: DeviceItem;
  canFit: (width: number) => boolean;
  onChange: (modelId?: string) => void;
}

export function ModelPicker({ device, canFit, onChange }: ModelPickerProps) {
  const active = findModel(device.modelId);
  const [manufacturer, setManufacturer] = useState<string>(active?.manufacturer ?? "Schneider Electric");
  const models = MODELS.filter(m => m.specs.kind === device.kind);
  const manufacturers = [...new Set(models.map(m => m.manufacturer))];
  const summary = deviceParamSummary(device);

  if (!models.length) return <p className="sb-inspector-summary">{summary}</p>;

  return (
    <>
      <label className="sb-insp-field">
        Producent
        <select value={manufacturer} onChange={e => {
          setManufacturer(e.target.value);
          if (!e.target.value && active) onChange(undefined);
        }}>
          <option value="">Bez producenta</option>
          {manufacturers.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      {manufacturer && (
        <label className="sb-insp-field">
          Model
          <select
            value={manufacturer === active?.manufacturer ? device.modelId : ""}
            onChange={e => onChange(e.target.value)}
          >
            <option disabled value="">Wybierz model</option>
            {models.filter(m => m.manufacturer === manufacturer).map(({ specs }) => {
              const disabled = !canFit(specs.widthModules);
              const details = deviceParamSummary(specs).slice(kindMeta(specs.kind).shortLabel.length).trim();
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
