import { useEffect, useRef, useState } from "react";
import { Editor } from "../editor/Editor";
import { preloadSymbolImages } from "../editor/images";
import {
  bindProjectHandle,
  checkAutosave,
  exportBasicPdf,
  exportCurrentPdf,
  exportDetailedCablePlansPdf,
  forgetProjectHandle,
  importBackgroundFile,
  loadDemoProject,
  openProjectFile,
  persistAutosave,
  restoreAutosave,
  saveProject,
} from "../services/documentActions";
import { isTauri, pickOpenPath, readBytesFromPath } from "../services/desktop";
import {
  closeTab,
  fitView,
  getEditorState,
  hasUnsavedTabs,
  newProject,
  setRestoreAvailable,
  switchTab,
  useEditor,
} from "../state/editorStore";
import { createNewBoardProject, openBoardProjectFile, saveBoardProject } from "../switchboard/services/boardFiles";
import { hasUnsavedBoard } from "../switchboard/state/boardStore";
import { SwitchboardWorkspace } from "../switchboard/SwitchboardWorkspace";
import { RightPanel } from "../ui/RightPanel";
import { StatusBar } from "../ui/StatusBar";
import { SymbolPalette } from "../ui/SymbolPalette";
import { Toolbar } from "../ui/Toolbar";
import "./styles.css";

export type AppModule = "floorplan" | "switchboard";

function browserOpenPicker() {
  return (window as Window & {
    showOpenFilePicker?: (options: {
      multiple?: false;
      mode?: "readwrite";
      excludeAcceptAllOption?: boolean;
      types?: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<FileSystemFileHandle[]>;
  }).showOpenFilePicker;
}

function isFloorPlanFile(file: File) {
  const name = file.name.toLowerCase();
  return (
    file.type === "application/pdf" ||
    file.type.startsWith("image/") ||
    name.endsWith(".pdf") ||
    name.endsWith(".dxf") ||
    name.endsWith(".png") ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".webp")
  );
}

function shellClass(module: AppModule, showEditor: boolean): string {
  if (module === "switchboard") return "shell switchboard";
  return showEditor ? "shell" : "shell start";
}

export function App() {
  const openRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const openActionRef = useRef<() => void>(() => {});
  const moduleRef = useRef<AppModule>("floorplan");
  const restoreAvailable = useEditor((s) => s.restoreAvailable);
  const tabs = useEditor((s) => s.tabs);
  const activeTabId = useEditor((s) => s.activeTabId);
  const needsInitialFit = useEditor((s) => s.needsInitialFit);
  const viewport = useEditor((s) => s.viewport);
  const [pdfPrompt, setPdfPrompt] = useState<{ file: File; pages: number; tabId: string } | null>(null);
  const [page, setPage] = useState(1);
  const [importError, setImportError] = useState<string | null>(null);
  const [appModule, setAppModule] = useState<AppModule>("floorplan");

  moduleRef.current = appModule;

  useEffect(() => {
    void preloadSymbolImages();
    void checkAutosave();
    const timer = window.setInterval(() => void persistAutosave(), 20000);
    const onLeave = (e: BeforeUnloadEvent) => {
      void persistAutosave();
      if (isTauri() || (!hasUnsavedTabs() && !hasUnsavedBoard())) return;
      e.preventDefault();
    };
    const onKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (moduleRef.current === "switchboard") {
        if (ctrl && e.key.toLowerCase() === "s") {
          e.preventDefault();
          void saveBoardProject(e.shiftKey);
        }
        if (ctrl && e.key.toLowerCase() === "o") {
          e.preventDefault();
          if (isTauri()) {
            void openBoardProjectFile().catch(() => undefined);
          } else {
            document.querySelector<HTMLInputElement>('[data-testid="open-board-json"]')?.click();
          }
        }
        if (ctrl && e.key.toLowerCase() === "n") {
          e.preventDefault();
          createNewBoardProject();
        }
        return;
      }
      if (ctrl && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (getEditorState().tabs.length === 0) return;
        void saveProject(e.shiftKey);
      }
      if (ctrl && e.key.toLowerCase() === "o") {
        e.preventDefault();
        openActionRef.current();
      }
      if (ctrl && e.key.toLowerCase() === "n") {
        e.preventDefault();
        newProject();
      }
    };
    let cancelled = false;
    let unlistenClose: (() => void) | undefined;
    if (isTauri()) {
      void (async () => {
        const { getCurrentWindow } = await import("@tauri-apps/api/window");
        if (cancelled) return;
        const win = getCurrentWindow();
        unlistenClose = await win.onCloseRequested(async (event) => {
          await persistAutosave();
          if (!hasUnsavedTabs() && !hasUnsavedBoard()) return;
          event.preventDefault();
          const { ask } = await import("@tauri-apps/plugin-dialog");
          let discard = true;
          try {
            discard = await ask("Są niezapisane zmiany. Zamknąć aplikację?", {
              title: "ElectricPaint",
              kind: "warning",
            });
          } catch {
            discard = true;
          }
          if (discard) await win.destroy();
        });
        if (cancelled) {
          unlistenClose();
          unlistenClose = undefined;
        }
      })();
    }
    window.addEventListener("beforeunload", onLeave);
    window.addEventListener("keydown", onKeys);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("beforeunload", onLeave);
      window.removeEventListener("keydown", onKeys);
      unlistenClose?.();
    };
  }, []);

  useEffect(() => {
    if (appModule === "floorplan" && needsInitialFit) fitView();
  }, [appModule, activeTabId, needsInitialFit, viewport.width, viewport.height]);

  async function onImportFile(file: File | undefined, chosenPage?: number, tabId = getEditorState().activeTabId) {
    if (!file) return;
    if (getEditorState().tabs.length === 0) {
      newProject();
      tabId = getEditorState().activeTabId;
    }
    try {
      const result = await importBackgroundFile(file, chosenPage, tabId);
      setImportError(null);
      if (result.needsPage) {
        setPdfPrompt({ file, pages: result.pages, tabId });
        setPage(1);
      } else {
        setPdfPrompt(null);
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Nie można wczytać rzutu");
    }
  }

  async function onOpen() {
    try {
      if (isTauri()) {
        const path = await pickOpenPath();
        if (!path) return;
        const bytes = await readBytesFromPath(path);
        const name = path.split(/[\\/]/).pop() || path;
        const copy = new Uint8Array(bytes.byteLength);
        copy.set(bytes);
        const file = new File([copy], name);
        if (isFloorPlanFile(file)) {
          await onImportFile(file);
        } else {
          await openProjectFile(file, path);
        }
        return;
      }
      const picker = browserOpenPicker();
      if (!picker) {
        openRef.current?.click();
        return;
      }
      const handles = await picker({
        multiple: false,
        mode: "readwrite",
        excludeAcceptAllOption: false,
        types: [
          {
            description: "ElectricPaint",
            accept: { "application/octet-stream": [".epaint", ".dxf"] },
          },
          {
            description: "Rzut",
            accept: {
              "application/pdf": [".pdf"],
              "image/png": [".png"],
              "image/jpeg": [".jpg", ".jpeg"],
              "image/webp": [".webp"],
            },
          },
        ],
      });
      const handle = handles[0];
      if (!handle) return;
      const file = await handle.getFile();
      if (isFloorPlanFile(file)) {
        await onImportFile(file);
        return;
      }
      const tabId = await openProjectFile(file);
      if (tabId) bindProjectHandle(tabId, handle);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setImportError(err instanceof Error ? err.message : "Nie można otworzyć pliku");
    }
  }

  openActionRef.current = () => {
    void onOpen();
  };

  const showEditor = tabs.length > 0;
  const floorplanActive = appModule === "floorplan";

  return (
    <div className={shellClass(appModule, showEditor)}>
      <nav className="module-bar" aria-label="Moduły aplikacji">
        <button
          type="button"
          aria-pressed={floorplanActive}
          onClick={() => setAppModule("floorplan")}
        >
          Rzuty instalacji
        </button>
        <button
          type="button"
          aria-pressed={!floorplanActive}
          onClick={() => setAppModule("switchboard")}
        >
          Projektowanie rozdzielnicy
        </button>
      </nav>

      {floorplanActive && showEditor ? (
        <>
          <Toolbar
            onNew={() => newProject()}
            onOpen={() => openActionRef.current()}
            onSave={() => void saveProject(false)}
            onSaveAs={() => void saveProject(true)}
            onImport={() => importRef.current?.click()}
            onDemo={loadDemoProject}
            onExportBasicPdf={() => void exportBasicPdf()}
            onExportExtendedPdf={() => void exportCurrentPdf()}
            onExportDetailedPdf={() => void exportDetailedCablePlansPdf()}
          />
          <div className="tab-bar" role="tablist" aria-label="Otwarte rzuty">
            {tabs.map((tab) => (
              <div className={`tab-item ${tab.id === activeTabId ? "active" : ""}`} key={tab.id}>
                <button type="button" role="tab" aria-selected={tab.id === activeTabId} onClick={() => switchTab(tab.id)}>
                  {tab.title}{tab.dirty ? " •" : ""}
                </button>
                <button type="button" className="tab-close" aria-label={`Zamknij ${tab.title}`} onClick={() => {
                  if (closeTab(tab.id)) {
                    forgetProjectHandle(tab.id);
                    void persistAutosave();
                  }
                }}>×</button>
              </div>
            ))}
          </div>
          <SymbolPalette />
          <Editor />
          <RightPanel />
          <StatusBar />
        </>
      ) : null}

      {floorplanActive && !showEditor ? (
        <div className="start-screen">
          <h1>ElectricPaint</h1>
          <button type="button" onClick={() => newProject()}>Nowy projekt</button>
          <button type="button" onClick={() => openActionRef.current()}>Otwórz projekt</button>
          <button type="button" onClick={loadDemoProject}>Przykład</button>
          <button type="button" onClick={() => setAppModule("switchboard")}>
            Projektowanie rozdzielnicy
          </button>
        </div>
      ) : null}

      <SwitchboardWorkspace active={appModule === "switchboard"} />

      <input
        ref={openRef}
        className="hidden-file"
        data-testid="open-project"
        type="file"
        accept=".epaint,application/zip,application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp,.dxf"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          if (isFloorPlanFile(file)) {
            void onImportFile(file);
            return;
          }
          void openProjectFile(file).catch((err) => {
            setImportError(err instanceof Error ? err.message : "Nie można otworzyć projektu");
          });
        }}
      />
      <input
        ref={importRef}
        className="hidden-file"
        data-testid="import-background"
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf,.dxf"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void onImportFile(file);
        }}
      />
      {restoreAvailable && floorplanActive && (
        <div className="banner">
          Znaleziono autosave.
          <button type="button" onClick={() => void restoreAutosave()}>Przywróć</button>
          <button type="button" onClick={() => setRestoreAvailable(false)}>Odrzuć</button>
        </div>
      )}
      {importError && (
        <div className="banner">
          {importError}
          <button type="button" onClick={() => setImportError(null)}>OK</button>
        </div>
      )}
      {pdfPrompt && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>Wybierz stronę PDF</h3>
            <p>Dokument ma {pdfPrompt.pages} stron.</p>
            <label className="field">
              Numer strony
              <input
                type="number"
                min={1}
                max={pdfPrompt.pages}
                value={page}
                onChange={(e) => setPage(Number(e.target.value) || 1)}
              />
            </label>
            <div className="row">
              <button type="button" onClick={() => void onImportFile(pdfPrompt.file, page, pdfPrompt.tabId)}>Wczytaj</button>
              <button type="button" onClick={() => setPdfPrompt(null)}>Anuluj</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
