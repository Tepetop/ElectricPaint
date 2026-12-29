import { useEffect, useRef, useState } from "react";
import { formatMeters, lengthInMeters } from "../domain/geometry";
import { isCable, type CableRoute } from "../domain/types";
import { commitElementPatch, useEditor } from "../state/editorStore";
import { GroupsPanel } from "./GroupsPanel";
import { LayersPanel } from "./LayersPanel";
import { PropertiesPanel } from "./PropertiesPanel";

type InspectorTab = "properties" | "groups" | "layers" | "cables";

const TABS: { id: InspectorTab; label: string }[] = [
  { id: "properties", label: "Właściwości" },
  { id: "groups", label: "Grupy" },
  { id: "layers", label: "Warstwy" },
  { id: "cables", label: "Trasy" },
];

export function RightPanel() {
  const elements = useEditor((s) => s.project.elements);
  const layers = useEditor((s) => s.project.layers);
  const scaleReference = useEditor((s) => s.project.scaleReference);
  const selectedIds = useEditor((s) => s.selectedIds);
  const [tab, setTab] = useState<InspectorTab>("properties");
  const previousSelection = useRef(selectedIds.length);
  const hidden = new Set(layers.filter((l) => !l.visible).map((l) => l.id));
  const cables = elements.filter((el): el is CableRoute => isCable(el) && !hidden.has(el.layerId));
  const lengths = cables.map((el) => lengthInMeters(el.points, scaleReference));
  const total = lengths.every((value) => value != null) && lengths.length > 0
    ? lengths.reduce((sum, value) => sum + (value ?? 0), 0)
    : null;

  useEffect(() => {
    if (selectedIds.length > 0 && previousSelection.current === 0) setTab("properties");
    previousSelection.current = selectedIds.length;
  }, [selectedIds.length]);

  return (
    <aside className="right-panel">
      <div className="inspector-tabs" role="tablist" aria-label="Panel boczny">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={tab === item.id ? "active" : ""}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tab === "properties" ? (
        <div className="inspector-pane" role="tabpanel">
          <h2 className="panel-title">Właściwości</h2>
          <PropertiesPanel />
        </div>
      ) : null}
      {tab === "groups" ? (
        <div className="inspector-pane" role="tabpanel">
          <GroupsPanel />
        </div>
      ) : null}
      {tab === "layers" ? (
        <div className="inspector-pane" role="tabpanel">
          <LayersPanel />
        </div>
      ) : null}
      {tab === "cables" ? (
        <div className="inspector-pane" role="tabpanel">
          <div className="section">
            <strong>Legenda tras</strong>
            {cables.length === 0 && <p className="legend">Brak widocznych przewodów.</p>}
            {cables.length > 0 && (
              <p className="legend">Suma: {total == null ? "brak skali" : formatMeters(total)}</p>
            )}
            {cables.map((el) => {
              const meters = lengthInMeters(el.points, scaleReference);
              const hiddenCable = el.visible === false;
              return (
                <div key={el.id} className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                  <span className="legend">
                    <span className="swatch" style={{ background: el.color, opacity: hiddenCable ? 0.35 : 1 }} />
                    {el.name}
                    {` · ${meters == null ? "brak skali" : formatMeters(meters)}`}
                  </span>
                  <button type="button" onClick={() => commitElementPatch(el.id, { visible: hiddenCable })}>
                    {hiddenCable ? "Pokaż" : "Schowaj"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
