import { useEffect, useState } from "react";
import { ToolbarMenu } from "../../ui/ToolbarMenu";
import { MAX_BOARD_SCALE, MIN_BOARD_SCALE } from "../board/geometry";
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
    if (clamp) setDraft(String(value));
    else if (clamped === value) setDraft(String(value));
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
        onBlur={(e) => commit(e.target.value, true)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commit(e.currentTarget.value, true);
            e.currentTarget.blur();
          }
        }}
      />
    </label>
  );
}

interface TopBarProps {
  history: HistoryState;
  dispatch: (action: ProjectAction) => void;
  scale: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onFit: () => void;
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
  onZoomOut,
  onZoomIn,
  onFit,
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
    <header className="toolbar sb-toolbar">
      <div className="sb-toolbar-row">
        <input
          className="sb-topbar-name"
          value={p.name}
          onChange={(e) => dispatch({ type: "SET_NAME", name: e.target.value })}
          aria-label="Nazwa projektu"
          title="Nazwa projektu"
        />
        <div className="sep" />
        <div className="group" role="group" aria-label="Plik">
          <button type="button" onClick={onNewProject}>Nowy</button>
          <button type="button" onClick={onOpenJson}>Otwórz</button>
          <button type="button" onClick={onSaveJson}>Zapisz</button>
          <ToolbarMenu label="Plik">
            <button type="button" role="menuitem" onClick={onSaveJsonAs}>Zapisz jako</button>
          </ToolbarMenu>
        </div>
        <div className="sep" />
        <div className="group" role="group" aria-label="Historia">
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
        </div>
        <div className="sep" />
        <div className="group" role="group" aria-label="Widok">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Pomniejsz"
            disabled={scale <= MIN_BOARD_SCALE}
          >
            −
          </button>
          <span>{Math.round(scale * 100)}%</span>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Powiększ"
            disabled={scale >= MAX_BOARD_SCALE}
          >
            +
          </button>
          <button type="button" onClick={onFit}>Dopasuj</button>
          <button
            type="button"
            className={p.showLegend ? "active" : ""}
            aria-pressed={p.showLegend}
            onClick={() => dispatch({ type: "SET_SHOW_LEGEND", show: !p.showLegend })}
          >
            Legenda
          </button>
        </div>
        <div className="sep" />
        <div className="group" role="group" aria-label="Eksport">
          <ToolbarMenu label="Eksport">
            <button
              type="button"
              role="menuitem"
              className={exportTheme === "print" ? "active" : ""}
              onClick={(event) => {
                event.stopPropagation();
                onExportThemeChange("print");
              }}
            >
              Jasny (druk)
            </button>
            <button
              type="button"
              role="menuitem"
              className={exportTheme === "dark" ? "active" : ""}
              onClick={(event) => {
                event.stopPropagation();
                onExportThemeChange("dark");
              }}
            >
              Ciemny
            </button>
            <button type="button" role="menuitem" onClick={onExportSvg}>SVG</button>
            <button type="button" role="menuitem" onClick={onExportPng}>PNG</button>
          </ToolbarMenu>
        </div>
        <span className={dirty ? "dirty" : ""}>{dirty ? "Niezapisane" : filePath || "Nowy projekt"}</span>
      </div>
      <div className="sb-toolbar-row sb-toolbar-setup">
        <div className="group" role="group" aria-label="Obudowa">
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
        </div>
      </div>
    </header>
  );
}
