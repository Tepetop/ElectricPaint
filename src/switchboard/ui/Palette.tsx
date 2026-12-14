import { DeviceSymbol } from "../board/DeviceSymbol";
import { DEVICE_HEIGHT_MM, MODULE_MM } from "../board/geometry";
import { DARK_THEME } from "../board/theme";
import { createDevice, KIND_META } from "../model/catalog";
import type { DeviceKind } from "../model/types";

const entries = KIND_META.map(meta => ({
  ...meta,
  device: createDevice(meta.kind, meta.kind === "phase_light" ? "3F" : "1F", 0, 0, meta.kind),
}));

interface PaletteProps {
  activeKind: DeviceKind | null;
  onPick: (kind: DeviceKind) => void;
}

export function Palette({ activeKind, onPick }: PaletteProps) {
  return (
    <aside className="sb-palette">
      <h2>Katalog</h2>
      <p className="sb-palette-hint">Wybierz aparat, a następnie model w panelu po prawej.</p>
      <ul>
        {entries.map((k) => (
          <li key={k.kind}>
            <button
              type="button"
              aria-pressed={activeKind === k.kind}
              className={activeKind === k.kind ? "sb-palette-item active" : "sb-palette-item"}
              onClick={() => onPick(k.kind)}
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
