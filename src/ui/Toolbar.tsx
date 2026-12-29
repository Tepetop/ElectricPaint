import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  fitView,
  redo,
  setShowGrid,
  setSnap,
  setZoom,
  undo,
  useEditor,
} from "../state/editorStore";

type Props = {
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onSaveAs: () => void;
  onImport: () => void;
  onDemo: () => void;
  onExportBasicPdf: () => void;
  onExportExtendedPdf: () => void;
  onExportDetailedPdf: () => void;
};

function ToolbarMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div className="toolbar-menu" ref={rootRef}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open ? (
        <div className="toolbar-menu-list" role="menu" aria-label={label}>
          <div onClick={() => setOpen(false)}>{children}</div>
        </div>
      ) : null}
    </div>
  );
}

export function Toolbar(props: Props) {
  const zoom = useEditor((s) => s.zoom);
  const showGrid = useEditor((s) => s.showGrid);
  const snap = useEditor((s) => s.snap);
  const dirty = useEditor((s) => s.dirty);
  const filePath = useEditor((s) => s.filePath);
  const undoDepth = useEditor((s) => s.undoDepth);
  const redoDepth = useEditor((s) => s.redoDepth);

  return (
    <header className="toolbar">
      <h1>ElectricPaint</h1>
      <div className="group" role="group" aria-label="Plik">
        <button type="button" onClick={props.onNew}>Nowy</button>
        <button type="button" onClick={props.onOpen}>Otwórz</button>
        <button type="button" onClick={props.onSave}>Zapisz</button>
        <ToolbarMenu label="Plik">
          <button type="button" role="menuitem" onClick={props.onSaveAs}>Zapisz jako</button>
          <button type="button" role="menuitem" onClick={props.onImport}>Importuj rzut</button>
          <button type="button" role="menuitem" onClick={props.onDemo}>Przykład</button>
        </ToolbarMenu>
      </div>
      <div className="sep" />
      <div className="group" role="group" aria-label="Historia">
        <button type="button" disabled={undoDepth === 0} onClick={undo}>Cofnij</button>
        <button type="button" disabled={redoDepth === 0} onClick={redo}>Ponów</button>
      </div>
      <div className="sep" />
      <div className="group" role="group" aria-label="Widok">
        <button type="button" onClick={() => setZoom(Math.max(0.1, zoom / 1.15))} aria-label="Pomniejsz">−</button>
        <span>{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom(Math.min(8, zoom * 1.15))} aria-label="Powiększ">+</button>
        <button type="button" onClick={fitView}>Dopasuj</button>
        <button type="button" className={showGrid ? "active" : ""} onClick={() => setShowGrid(!showGrid)}>Siatka</button>
        <button type="button" className={snap ? "active" : ""} onClick={() => setSnap(!snap)}>Przyciąganie</button>
      </div>
      <div className="sep" />
      <div className="group" role="group" aria-label="Eksport">
        <ToolbarMenu label="PDF">
          <button type="button" role="menuitem" onClick={props.onExportBasicPdf}>Zapisz do PDF wydruk podstawowy</button>
          <button type="button" role="menuitem" onClick={props.onExportExtendedPdf}>Zapisz do PDF wydruk rozszerzony</button>
          <button type="button" role="menuitem" onClick={props.onExportDetailedPdf}>Zapisz do PDF szczegółowe rzuty</button>
        </ToolbarMenu>
      </div>
      <span className={dirty ? "dirty" : ""}>{dirty ? "Niezapisane" : filePath || "Nowy projekt"}</span>
    </header>
  );
}
