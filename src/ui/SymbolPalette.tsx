import { useEffect, useMemo, useState } from "react";
import { CATEGORY_LABELS, SYMBOL_CATALOG, symbolDataUrl, type SymbolCategory } from "../catalog/symbols";
import { metersToMm, mmToMeters } from "../domain/geometry";
import { isSymbol, type CableStyle } from "../domain/types";
import {
  commitApplyLabelScale,
  commitApplySymbolScale,
  commitScaleAllLabels,
  commitScaleAllSymbols,
  commitScaleLength,
  clearSelection,
  setCableStyle,
  setMultiSelect,
  setPendingSymbol,
  setTool,
  useEditor,
} from "../state/editorStore";

const COLORS = ["#1d4ed8", "#b91c1c", "#15803d", "#b45309", "#6d28d9", "#111827", "#0f766e"];

export function SymbolPalette() {
  const tool = useEditor((s) => s.tool);
  const pending = useEditor((s) => s.pendingSymbolKind);
  const cableColor = useEditor((s) => s.cableColor);
  const cableWidth = useEditor((s) => s.cableWidth);
  const cableStyle = useEditor((s) => s.cableStyle);
  const cableDraftSymbolIds = useEditor((s) => s.cableDraftSymbolIds);
  const defaultSymbolScale = useEditor((s) => s.project.defaultSymbolScale);
  const defaultLabelScale = useEditor((s) => s.project.defaultLabelScale);
  const scaleReference = useEditor((s) => s.project.scaleReference);
  const selectedIds = useEditor((s) => s.selectedIds);
  const multiSelect = useEditor((s) => s.multiSelect);
  const elements = useEditor((s) => s.project.elements);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SymbolCategory | null>(null);

  const selected = selectedIds.length === 1
    ? elements.find((el) => el.id === selectedIds[0])
    : undefined;
  const selectedSymbol = selected && isSymbol(selected) ? selected : undefined;
  const scaleValue = selectedSymbol?.scale ?? defaultSymbolScale;
  const labelScaleValue = selectedSymbol ? (selectedSymbol.labelScale ?? 1) : defaultLabelScale;
  const [scaleDraft, setScaleDraft] = useState(String(scaleValue));
  const [labelScaleDraft, setLabelScaleDraft] = useState(String(labelScaleValue));
  useEffect(() => setScaleDraft(String(scaleValue)), [scaleValue]);
  useEffect(() => setLabelScaleDraft(String(labelScaleValue)), [labelScaleValue]);
  const scalePoints = useEditor((s) => s.scaleDraft);

  const searching = query.trim().length > 0;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SYMBOL_CATALOG.filter((item) => {
      if (q) return item.name.toLowerCase().includes(q) || item.kind.includes(q);
      return category != null && item.category === category;
    });
  }, [query, category]);

  const categories = ["switches", "sockets", "outlets", "lighting", "other"] as SymbolCategory[];

  useEffect(() => {
    if (!pending) return;
    const item = SYMBOL_CATALOG.find((entry) => entry.kind === pending);
    if (item) setCategory(item.category);
  }, [pending]);

  return (
    <aside className="left-panel">
      <div className="left-tools">
        <h2 className="panel-title">Narzędzia</h2>
        <div className="tool-row">
          <button type="button" className={tool === "select" && !multiSelect ? "active" : ""} onClick={() => setMultiSelect(false)}>Zaznacz</button>
          <button type="button" className={multiSelect ? "active" : ""} aria-pressed={multiSelect} onClick={() => setMultiSelect(!multiSelect)}>Wybór wielu</button>
          <button type="button" className={tool === "pan" ? "active" : ""} onClick={() => setTool("pan")}>Przesuwanie</button>
          <button type="button" className={tool === "cable" ? "active" : ""} onClick={() => setTool("cable")}>Przewód</button>
          <button type="button" className={tool === "scale" ? "active" : ""} onClick={() => setTool("scale")}>Skala rzutu</button>
          <button type="button" className={tool === "text" ? "active" : ""} onClick={() => setTool("text")}>Tekst</button>
        </div>
        {tool === "select" && (
          <div className="section">
            <p className="legend">{multiSelect ? "Klikaj symbole, aby dodać je do zaznaczenia albo z niego zdjąć. Warstwę zmienisz po prawej." : "Shift albo ramka zaznacza wiele. PPM na przewodzie pokazuje trasy obok."}</p>
            {selectedIds.length > 0 && <button type="button" onClick={clearSelection}>Wyczyść zaznaczenie ({selectedIds.length})</button>}
          </div>
        )}
        {tool === "scale" && (
          <div className="section">
            <p className="legend">Kliknij dwa punkty na rzucie, potem wpisz długość w milimetrach.</p>
          </div>
        )}
        {tool === "scale" && (scalePoints.length === 2 || (scalePoints.length === 0 && scaleReference)) && (
          <ScaleLengthField key={scalePoints.length === 2 ? `${scalePoints[0].x},${scalePoints[0].y}:${scalePoints[1].x},${scalePoints[1].y}` : "saved"} lengthM={scaleReference?.lengthM ?? null} />
        )}
        {tool === "cable" && (
          <div className="section">
            <label className="field">Kolor
              <div className="row">
                {COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={cableColor === color ? "active" : ""}
                    style={{ background: color, width: 22, height: 22, padding: 0 }}
                    onClick={() => setCableStyle({ cableColor: color })}
                    aria-label={color}
                  />
                ))}
                <input type="color" value={cableColor} onChange={(e) => setCableStyle({ cableColor: e.target.value })} />
              </div>
            </label>
            <label className="field">Grubość
              <input type="number" min={1} max={12} value={cableWidth} onChange={(e) => setCableStyle({ cableWidth: Number(e.target.value) || 3 })} />
            </label>
            <label className="field">Styl
              <select value={cableStyle} onChange={(e) => setCableStyle({ cableStyle: e.target.value as CableStyle })}>
                <option value="solid">Ciągła</option>
                <option value="dashed">Przerywana</option>
                <option value="dot-dash">Kropka-kreska</option>
              </select>
            </label>
            <p className="legend">LPM ciągnie odcinek, PPM kończy trasę. Ctrl+klik podłącza symbol.</p>
            {cableDraftSymbolIds.length > 0 && (
              <p className="legend">Podłączone: {cableDraftSymbolIds.map((id) => {
                const symbol = elements.find((el) => el.id === id);
                return symbol && isSymbol(symbol) ? symbol.label : id;
              }).join(", ")}</p>
            )}
          </div>
        )}
        <details className="panel-fold">
          <summary>Rozmiar symboli i opisów</summary>
          <label className="field">Skaluj symbol
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={scaleDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setScaleDraft(raw);
                if (raw.trim() === "") return;
                const value = Number(raw);
                if (Number.isFinite(value) && value > 0) commitApplySymbolScale(value);
              }}
            />
          </label>
          <button type="button" onClick={() => {
            const value = scaleDraft.trim() === "" ? NaN : Number(scaleDraft);
            commitScaleAllSymbols(value);
          }}>Skaluj wszystkie</button>
          <p className="legend">Nowe symbole dostają tę skalę. Zaznaczony symbol też zostanie przeskalowany. Opis rośnie razem z nim.</p>
          <label className="field">Skaluj opis
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={labelScaleDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setLabelScaleDraft(raw);
                if (raw.trim() === "") return;
                const value = Number(raw);
                if (Number.isFinite(value) && value > 0) commitApplyLabelScale(value);
              }}
            />
          </label>
          <button type="button" onClick={() => {
            const value = labelScaleDraft.trim() === "" ? NaN : Number(labelScaleDraft);
            commitScaleAllLabels(value);
          }}>Skaluj wszystkie opisy</button>
          <p className="legend">Mnożnik samego opisu. Skala symbolu go nie nadpisuje.</p>
        </details>
      </div>
      <div className="symbol-library">
        <h2 className="panel-title">Symbole</h2>
        <input className="search" placeholder="Szukaj symbolu…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="symbol-groups" role="group" aria-label="Grupy symboli">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={!searching && category === item ? "active" : ""}
              aria-pressed={!searching && category === item}
              onClick={() => {
                setQuery("");
                setCategory((current) => (!searching && current === item ? null : item));
              }}
            >
              {CATEGORY_LABELS[item]}
            </button>
          ))}
        </div>
        {!searching && category == null ? (
          <p className="legend">Wybierz grupę, aby zobaczyć symbole.</p>
        ) : null}
        {filtered.length === 0 && (searching || category != null) ? (
          <p className="legend">Brak symboli.</p>
        ) : null}
        {filtered.length > 0 ? (
          <div className="symbol-grid">
            {filtered.map((item) => (
              <button
                key={item.kind}
                type="button"
                className={pending === item.kind ? "active" : ""}
                onClick={() => setPendingSymbol(item.kind)}
              >
                <span className="symbol-btn">
                  <img src={symbolDataUrl(item)} alt="" />
                  {item.name}
                </span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </aside>
  );
}

function ScaleLengthField({ lengthM }: { lengthM: number | null }) {
  const display = lengthM == null ? "" : String(metersToMm(lengthM));
  const [draft, setDraft] = useState(display);
  useEffect(() => {
    setDraft(display);
  }, [display]);

  return (
    <div className="section">
      <label className="field">Długość odcinka (mm)
        <input
          type="number"
          step="1"
          min="1"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      </label>
      <button type="button" onClick={() => {
        const value = draft.trim() === "" ? NaN : Number(draft);
        if (Number.isFinite(value) && value > 0) commitScaleLength(mmToMeters(value));
      }}>Zatwierdź skalę</button>
    </div>
  );
}
