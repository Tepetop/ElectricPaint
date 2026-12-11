import { KIND_META } from "../model/catalog";
import type { DeviceKind } from "../model/types";

interface PaletteProps {
  activeKind: DeviceKind | null;
  onPick: (kind: DeviceKind) => void;
}

export function Palette({ activeKind, onPick }: PaletteProps) {
  return (
    <aside className="sb-palette">
      <h2>Katalog</h2>
      <p className="sb-palette-hint">Kliknij, potem upuść na szynę</p>
      <ul>
        {KIND_META.map((k) => (
          <li key={k.kind}>
            <button
              type="button"
              className={activeKind === k.kind ? "sb-palette-item active" : "sb-palette-item"}
              onClick={() => onPick(k.kind)}
            >
              <span className="sb-palette-swatch" style={{ background: k.accent }} />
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
