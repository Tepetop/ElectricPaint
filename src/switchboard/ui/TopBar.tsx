import { useEffect, useState } from "react";
import type { ExportTheme, HistoryState, SupplySystem } from "../model/types";
import { MAX_MODULES, MAX_ROWS, MIN_MODULES, MIN_ROWS } from "../model/types";
import type { ProjectAction } from "../model/reducer";

function DimField({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onCommit: (n: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commit = (raw: string, clamp: boolean) => {
    if (raw.trim() === "") {
      if (clamp) setDraft(String(value));
      return;
    }
    const next = Number(raw);
    if (!Number.isFinite(next)) {
      if (clamp) setDraft(String(value));
      return;
    }
    const rounded = Math.round(next);
    if (!clamp && (rounded !== next || rounded < min || rounded > max)) return;
    const clamped = Math.min(max, Math.max(min, rounded));
    if (clamped !== value) onCommit(clamped);
    else setDraft(String(value));
  };

  return (
    <label className="sb-topbar-field">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={draft}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          commit(raw, false);
        }}
        onBlur={() => commit(draft, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}

interface TopBarProps {
  history: HistoryState;
  dispatch: (action: ProjectAction) => void;
  scale: number;
  onScaleChange: (s: number) => void;
  exportTheme: ExportTheme;
  onExportThemeChange: (t: ExportTheme) => void;
  onSaveJson: () => void;
  onSaveJsonAs: () => void;
  onOpenJson: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onNewProject: () => void;
  onRequestResize: (rows: number, modules: number) => void;
  dirty: boolean;
  filePath: string | null;
}

export function TopBar({
  history,
  dispatch,
  scale,
  onScaleChange,
  exportTheme,
  onExportThemeChange,
  onSaveJson,
  onSaveJsonAs,
  onOpenJson,
  onExportSvg,
  onExportPng,
  onNewProject,
  onRequestResize,
  dirty,
  filePath,
}: TopBarProps) {
  const p = history.present;

  return (
    <header className="sb-topbar">
      <input
        className="sb-topbar-name"
        value={p.name}
        onChange={(e) => dispatch({ type: "SET_NAME", name: e.target.value })}
        title="Nazwa projektu"
      />

      <DimField
        label="Moduły"
        value={p.modulesPerRow}
        min={MIN_MODULES}
        max={MAX_MODULES}
        onCommit={(modules) => onRequestResize(p.rows, modules)}
      />

      <DimField
        label="Rzędy"
        value={p.rows}
        min={MIN_ROWS}
        max={MAX_ROWS}
        onCommit={(rows) => onRequestResize(rows, p.modulesPerRow)}
      />

      <label className="sb-topbar-field">
        Układ
        <select
          value={p.supply}
          onChange={(e) =>
            dispatch({ type: "SET_SUPPLY", supply: e.target.value as SupplySystem })
          }
        >
          <option value="1F">1-fazowy</option>
          <option value="3F">3-fazowy</option>
        </select>
      </label>

      <label className="sb-topbar-field">
        Skala
        <input
          type="range"
          min={0.35}
          max={3}
          step={0.05}
          value={scale}
          onChange={(e) => onScaleChange(Number(e.target.value))}
        />
      </label>

      <label className="sb-topbar-check">
        <input
          type="checkbox"
          checked={p.showLegend}
          onChange={(e) => dispatch({ type: "SET_SHOW_LEGEND", show: e.target.checked })}
        />
        Legenda
      </label>

      <div className="sb-topbar-actions">
        <button
          type="button"
          disabled={history.past.length === 0}
          onClick={() => dispatch({ type: "UNDO" })}
          title="Ctrl+Z"
        >
          Cofnij
        </button>
        <button
          type="button"
          disabled={history.future.length === 0}
          onClick={() => dispatch({ type: "REDO" })}
          title="Ctrl+Y"
        >
          Ponów
        </button>
        <button type="button" onClick={onNewProject}>
          Nowy
        </button>
        <button type="button" onClick={onSaveJson}>
          Zapisz
        </button>
        <button type="button" onClick={onSaveJsonAs}>
          Zapisz jako
        </button>
        <button type="button" onClick={onOpenJson}>
          Otwórz
        </button>
        <label className="sb-topbar-field">
          Eksport
          <select
            value={exportTheme}
            onChange={(e) => onExportThemeChange(e.target.value as ExportTheme)}
          >
            <option value="print">Jasny (druk)</option>
            <option value="dark">Ciemny</option>
          </select>
        </label>
        <button type="button" onClick={onExportSvg}>
          SVG
        </button>
        <button type="button" onClick={onExportPng}>
          PNG
        </button>
      </div>
      <span className={dirty ? "dirty" : ""}>{dirty ? "Niezapisane" : filePath || "Nowy projekt"}</span>
    </header>
  );
}
