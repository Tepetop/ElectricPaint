import { useState } from "react";
import { DeviceSymbol } from "../board/DeviceSymbol";
import { DEVICE_HEIGHT_MM, MODULE_MM } from "../board/geometry";
import { DARK_THEME } from "../board/theme";
import { createDevice, KIND_META } from "../model/catalog";
import type { DeviceKind, SupplySystem } from "../model/types";
import { ModelPicker } from "./ModelPicker";

const entries = KIND_META.map(meta => ({
  ...meta,
  device: createDevice(meta.kind, meta.kind === "phase_light" ? "3F" : "1F", 0, 0, meta.kind),
}));

interface PaletteProps {
  activeKind: DeviceKind | null;
  modelId?: string;
  supply: SupplySystem;
  showModel: boolean;
  canFit: (width: number) => boolean;
  onPick: (kind: DeviceKind) => void;
  onModel: (kind: DeviceKind, modelId?: string) => void;
}

export function Palette({ activeKind, modelId, supply, showModel, canFit, onPick, onModel }: PaletteProps) {
  const [browseKind, setBrowseKind] = useState<DeviceKind>("mcb");
  const kind = activeKind ?? browseKind;
  const draft = createDevice(kind, supply, 0, 0, "palette", activeKind ? modelId : undefined);

  return (
    <aside className="sb-palette">
      <h2>Katalog</h2>
      {showModel ? (
        <ModelPicker
          key={`${kind}-${modelId ?? ""}`}
          device={draft}
          canFit={canFit}
          onChange={(next) => onModel(kind, next)}
        />
      ) : (
        <p className="sb-palette-hint">Zaznaczony aparat edytujesz po prawej.</p>
      )}
      <ul>
        {entries.map((k) => (
          <li key={k.kind}>
            <button
              type="button"
              aria-pressed={activeKind === k.kind}
              className={activeKind === k.kind ? "sb-palette-item active" : "sb-palette-item"}
              onClick={() => {
                setBrowseKind(k.kind);
                onPick(k.kind);
              }}
            >
              <svg className="sb-palette-swatch" aria-hidden="true"
                viewBox={`0 0 ${k.device.widthModules * MODULE_MM} ${DEVICE_HEIGHT_MM}`}>
                <DeviceSymbol device={k.device} theme={DARK_THEME} />
              </svg>
              <span>
                <strong>{k.shortLabel}</strong>
                <small>{k.label}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
