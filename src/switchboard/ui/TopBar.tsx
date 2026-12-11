import type { ExportTheme, HistoryState, SupplySystem } from "../model/types";
import { MAX_MODULES, MAX_ROWS, MIN_MODULES, MIN_ROWS } from "../model/types";
import type { ProjectAction } from "../model/reducer";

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

      <label className="sb-topbar-field">
        Moduły
        <input
          type="number"
          min={MIN_MODULES}
          max={MAX_MODULES}
          value={p.modulesPerRow}
          onChange={(e) => onRequestResize(p.rows, Number(e.target.value))}
        />
      </label>

      <label className="sb-topbar-field">
        Rzędy
        <input
          type="number"
          min={MIN_ROWS}
          max={MAX_ROWS}
          value={p.rows}
          onChange={(e) => onRequestResize(Number(e.target.value), p.modulesPerRow)}
        />
      </label>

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
