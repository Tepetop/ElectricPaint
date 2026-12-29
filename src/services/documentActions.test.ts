import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { inspectPdf, rasterizePdfPage } from "./background";
import { clearAutosave, readAutosave, writeAutosave } from "./autosave";
import { writeFile } from "@tauri-apps/plugin-fs";
import { save } from "@tauri-apps/plugin-dialog";
import { isTauri, resolvePdfPairPaths, saveBytesWithDialog } from "./desktop";
import { exportDetailedCablePlansPdfBytes, exportPdfPairBytes, exportPlanPdfBytes } from "../editor/exportDoc";
import { bindProjectHandle, exportBasicPdf, exportCurrentPdf, exportDetailedCablePlansPdf, importBackgroundFile, openProjectFile, persistAutosave, restoreAutosave, saveProject } from "./documentActions";
import { packProject } from "./projectFiles";
import { getEditorState, getTabState, newProject, placeAt, resetEditorForTests, setPendingSymbol, switchTab } from "../state/editorStore";
import { createEmptyProject } from "../domain/project";

vi.mock("./autosave", () => ({
  clearAutosave: vi.fn().mockResolvedValue(undefined),
  readAutosave: vi.fn().mockResolvedValue(null),
  writeAutosave: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./desktop", async () => {
  const actual = await vi.importActual<typeof import("./desktop")>("./desktop");
  return {
    ...actual,
    isTauri: vi.fn(() => false),
    saveBytesWithDialog: vi.fn().mockResolvedValue("zapis.epaint"),
  };
});
vi.mock("@tauri-apps/plugin-fs", () => ({
  writeFile: vi.fn().mockResolvedValue(undefined),
  readFile: vi.fn(),
}));
vi.mock("./background", () => ({
  inspectPdf: vi.fn(),
  rasterizePdfPage: vi.fn(),
  loadImageBackground: vi.fn(),
}));
vi.mock("@tauri-apps/plugin-dialog", () => ({
  save: vi.fn(),
}));
vi.mock("../editor/exportDoc", () => ({
  exportPdfPairBytes: vi.fn(),
  exportPlanPdfBytes: vi.fn(),
  exportDetailedCablePlansPdfBytes: vi.fn(),
}));

beforeEach(() => {
  resetEditorForTests();
});

afterEach(() => {
  vi.clearAllMocks();
  vi.mocked(isTauri).mockImplementation(() => false);
  delete (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__;
  resetEditorForTests();
});

async function withDownloads(run: (names: string[]) => Promise<void>) {
  const names: string[] = [];
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    names.push(this.download);
  });
  const blobUrl = URL as unknown as {
    createObjectURL?: (blob: Blob) => string;
    revokeObjectURL?: (url: string) => void;
  };
  const originalCreate = blobUrl.createObjectURL;
  const originalRevoke = blobUrl.revokeObjectURL;
  blobUrl.createObjectURL = () => "blob:pdf";
  blobUrl.revokeObjectURL = () => {};
  vi.useFakeTimers();
  try {
    const pending = run(names);
    await vi.runAllTimersAsync();
    await pending;
  } finally {
    vi.useRealTimers();
    click.mockRestore();
    if (originalCreate) blobUrl.createObjectURL = originalCreate;
    else delete blobUrl.createObjectURL;
    if (originalRevoke) blobUrl.revokeObjectURL = originalRevoke;
    else delete blobUrl.revokeObjectURL;
  }
}

async function epaintFile(name: string) {
  const bytes = await packProject(createEmptyProject("Dom"), null);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const file = new File([copy], name);
  file.arrayBuffer = async () => copy.buffer;
  return file;
}

describe("document actions with tabs", () => {
  it("zapis po przełączeniu oznacza jako zapisany rzut, który rozpoczął operację", async () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 20, y: 20 });
    const firstId = getEditorState().activeTabId;
    const saving = saveProject(false);
    newProject();
    setPendingSymbol("socket-single");
    placeAt({ x: 40, y: 40 });
    const secondId = getEditorState().activeTabId;
    await saving;
    expect(saveBytesWithDialog).toHaveBeenCalledOnce();
    expect(getTabState(firstId)?.dirty).toBe(false);
    expect(getTabState(firstId)?.filePath).toBe("zapis.epaint");
    expect(getTabState(secondId)?.dirty).toBe(true);
    expect(getTabState(secondId)?.filePath).toBeNull();
  });

  it("autosave zapisuje tylko zmienione zakładki i nie kasuje pozostałych po zapisie", async () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 20, y: 20 });
    const firstId = getEditorState().activeTabId;
    newProject();
    setPendingSymbol("socket-single");
    placeAt({ x: 40, y: 40 });
    const secondId = getEditorState().activeTabId;
    await persistAutosave();
    const firstBundle = vi.mocked(writeAutosave).mock.lastCall?.[0];
    expect(firstBundle && "tabs" in firstBundle && firstBundle.tabs.map((tab) => tab.id)).toEqual([firstId, secondId]);
    switchTab(firstId);
    await saveProject(false);
    const secondBundle = vi.mocked(writeAutosave).mock.lastCall?.[0];
    expect(secondBundle && "tabs" in secondBundle && secondBundle.tabs.map((tab) => tab.id)).toEqual([secondId]);
    expect(clearAutosave).not.toHaveBeenCalled();
  });

  it("wynik importu PDF trafia do zakładki, która rozpoczęła import", async () => {
    const firstId = getEditorState().activeTabId;
    let resolvePage!: (value: Awaited<ReturnType<typeof rasterizePdfPage>>) => void;
    const pageResult = new Promise<Awaited<ReturnType<typeof rasterizePdfPage>>>((resolve) => { resolvePage = resolve; });
    vi.mocked(inspectPdf).mockResolvedValue({ pages: 1, pdf: {} as Awaited<ReturnType<typeof inspectPdf>>["pdf"] });
    vi.mocked(rasterizePdfPage).mockReturnValue(pageResult);
    const loading = importBackgroundFile(new File(["pdf"], "rzut.pdf", { type: "application/pdf" }), 1, firstId);
    newProject();
    const secondId = getEditorState().activeTabId;
    resolvePage({ dataUrl: "data:image/png;base64,AA==", filename: "strona-1.png", mimeType: "image/png", width: 400, height: 300, kind: "pdf", page: 1 });
    await loading;
    expect(getTabState(firstId)?.project.background?.kind).toBe("pdf");
    expect(getTabState(firstId)?.backgroundDataUrl).toBe("data:image/png;base64,AA==");
    expect(getTabState(secondId)?.project.background).toBeNull();
  });

  it("zapis otwartego projektu nadpisuje ten plik", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    await openProjectFile(await epaintFile("dom.epaint"), "/home/tepe/rzuty/dom.epaint");
    setPendingSymbol("switch-single");
    placeAt({ x: 10, y: 10 });
    await saveProject(false);
    expect(writeFile).toHaveBeenCalledWith("/home/tepe/rzuty/dom.epaint", expect.any(Uint8Array));
    expect(saveBytesWithDialog).not.toHaveBeenCalled();
    expect(getEditorState().dirty).toBe(false);
    expect(getEditorState().filePath).toBe("/home/tepe/rzuty/dom.epaint");
    vi.mocked(writeFile).mockClear();
    await saveProject(true);
    expect(writeFile).not.toHaveBeenCalled();
    expect(saveBytesWithDialog).toHaveBeenCalledOnce();
  });

  it("sama nazwa pliku nie jest zapisywana w katalogu roboczym", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    await openProjectFile(await epaintFile("dom.epaint"));
    await saveProject(false);
    expect(writeFile).not.toHaveBeenCalled();
    expect(saveBytesWithDialog).toHaveBeenCalledOnce();
  });

  it("zapis w przeglądarce aktualizuje otwarty plik", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    const close = vi.fn().mockResolvedValue(undefined);
    const handle = {
      name: "dom.epaint",
      createWritable: vi.fn().mockResolvedValue({ write, close }),
    } as unknown as FileSystemFileHandle;
    const tabId = await openProjectFile(await epaintFile("dom.epaint"));
    bindProjectHandle(tabId!, handle);
    setPendingSymbol("switch-single");
    placeAt({ x: 10, y: 10 });
    await saveProject(false);
    expect(write).toHaveBeenCalledWith(expect.any(Uint8Array));
    expect(close).toHaveBeenCalledOnce();
    expect(saveBytesWithDialog).not.toHaveBeenCalled();
    expect(getEditorState().dirty).toBe(false);
    expect(getEditorState().filePath).toBe("dom.epaint");
  });

  it("eksport PDF używa nazwy zapisanego pliku projektu", async () => {
    vi.mocked(saveBytesWithDialog).mockResolvedValueOnce("/rzuty/nazwa_projektu.epaint");
    const planBytes = new Uint8Array([1, 2, 3]);
    const descriptionBytes = new Uint8Array([4]);
    vi.mocked(exportPdfPairBytes).mockResolvedValueOnce({ planBytes, descriptionBytes });
    await saveProject(true);
    expect(getEditorState().project.name).not.toBe("nazwa_projektu");

    await withDownloads(async (names) => {
      await exportCurrentPdf();
      expect(names).toEqual(["nazwa_projektu-rzut.pdf", "nazwa_projektu-opis.pdf"]);
    });
  });

  it("eksport PDF niezapisanego projektu używa nazwy projektu", async () => {
    const name = getEditorState().project.name;
    vi.mocked(exportPdfPairBytes).mockResolvedValueOnce({
      planBytes: new Uint8Array([1]),
      descriptionBytes: new Uint8Array([2]),
    });
    await withDownloads(async (names) => {
      await exportCurrentPdf();
      expect(names).toEqual([`${name}-rzut.pdf`, `${name}-opis.pdf`]);
    });
  });

  it("nazwa z okna zapisu wyznacza oba pliki PDF", () => {
    expect(resolvePdfPairPaths("/rzuty/dom-rzut.pdf")).toEqual({
      planPath: "/rzuty/dom-rzut.pdf",
      descriptionPath: "/rzuty/dom-opis.pdf",
    });
    expect(resolvePdfPairPaths("/rzuty/mieszkanie.pdf")).toEqual({
      planPath: "/rzuty/mieszkanie-rzut.pdf",
      descriptionPath: "/rzuty/mieszkanie-opis.pdf",
    });
    expect(resolvePdfPairPaths("C:\\rzuty\\dom-opis.PDF")).toEqual({
      planPath: "C:\\rzuty\\dom-rzut.pdf",
      descriptionPath: "C:\\rzuty\\dom-opis.pdf",
    });
  });

  it("eksport PDF w aplikacji zapisuje oba pliki po jednym oknie", async () => {
    vi.mocked(saveBytesWithDialog).mockResolvedValueOnce("/rzuty/nazwa_projektu.epaint");
    const planBytes = new Uint8Array([1, 2, 3]);
    const descriptionBytes = new Uint8Array([4, 5]);
    vi.mocked(exportPdfPairBytes).mockResolvedValue({ planBytes, descriptionBytes });
    await saveProject(true);
    (window as Window & { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__ = {};

    vi.mocked(save).mockResolvedValueOnce("/rzuty/nazwa_projektu-rzut.pdf");
    await exportCurrentPdf();
    expect(save).toHaveBeenCalledWith({
      defaultPath: "nazwa_projektu-rzut.pdf",
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    expect(writeFile).toHaveBeenNthCalledWith(1, "/rzuty/nazwa_projektu-rzut.pdf", planBytes);
    expect(writeFile).toHaveBeenNthCalledWith(2, "/rzuty/nazwa_projektu-opis.pdf", descriptionBytes);

    vi.mocked(writeFile).mockClear();
    vi.mocked(save).mockResolvedValueOnce("/rzuty/wlasna.pdf");
    await exportCurrentPdf();
    expect(writeFile).toHaveBeenNthCalledWith(1, "/rzuty/wlasna-rzut.pdf", planBytes);
    expect(writeFile).toHaveBeenNthCalledWith(2, "/rzuty/wlasna-opis.pdf", descriptionBytes);
  });

  it("anulowanie zapisu PDF nie tworzy plików", async () => {
    vi.mocked(exportPdfPairBytes).mockResolvedValueOnce({
      planBytes: new Uint8Array([1]),
      descriptionBytes: new Uint8Array([2]),
    });
    (window as Window & { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__ = {};
    vi.mocked(save).mockResolvedValueOnce(null);
    await exportCurrentPdf();
    expect(save).toHaveBeenCalledOnce();
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("wydruk podstawowy pobiera jeden plik -rzut.pdf", async () => {
    const name = getEditorState().project.name;
    vi.mocked(exportPlanPdfBytes).mockResolvedValueOnce(new Uint8Array([1, 2]));
    await withDownloads(async (names) => {
      await exportBasicPdf();
      expect(names).toEqual([`${name}-rzut.pdf`]);
    });
  });

  it("szczegółowe rzuty pobierają jeden plik -szczegolowe-rzuty.pdf", async () => {
    const name = getEditorState().project.name;
    vi.mocked(exportDetailedCablePlansPdfBytes).mockResolvedValueOnce(new Uint8Array([3]));
    await withDownloads(async (names) => {
      await exportDetailedCablePlansPdf();
      expect(names).toEqual([`${name}-szczegolowe-rzuty.pdf`]);
    });
  });

  it("wydruk podstawowy w aplikacji zapisuje jeden plik po jednym oknie", async () => {
    const name = getEditorState().project.name;
    const bytes = new Uint8Array([7, 8]);
    vi.mocked(exportPlanPdfBytes).mockResolvedValueOnce(bytes);
    (window as Window & { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__ = {};
    vi.mocked(save).mockResolvedValueOnce(`/rzuty/${name}-rzut.pdf`);
    await exportBasicPdf();
    expect(save).toHaveBeenCalledWith({
      defaultPath: `${name}-rzut.pdf`,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    expect(writeFile).toHaveBeenCalledOnce();
    expect(writeFile).toHaveBeenCalledWith(`/rzuty/${name}-rzut.pdf`, bytes);
  });

  it("szczegółowe rzuty w aplikacji zapisują jeden plik po jednym oknie", async () => {
    const name = getEditorState().project.name;
    const bytes = new Uint8Array([9]);
    vi.mocked(exportDetailedCablePlansPdfBytes).mockResolvedValueOnce(bytes);
    (window as Window & { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__ = {};
    vi.mocked(save).mockResolvedValueOnce(`/rzuty/${name}-szczegolowe-rzuty.pdf`);
    await exportDetailedCablePlansPdf();
    expect(save).toHaveBeenCalledWith({
      defaultPath: `${name}-szczegolowe-rzuty.pdf`,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    expect(writeFile).toHaveBeenCalledOnce();
    expect(writeFile).toHaveBeenCalledWith(`/rzuty/${name}-szczegolowe-rzuty.pdf`, bytes);
  });

  it("anulowanie zapisu pojedynczego PDF nie tworzy pliku", async () => {
    vi.mocked(exportPlanPdfBytes).mockResolvedValueOnce(new Uint8Array([1]));
    vi.mocked(exportDetailedCablePlansPdfBytes).mockResolvedValueOnce(new Uint8Array([2]));
    (window as Window & { __TAURI_INTERNALS__?: object }).__TAURI_INTERNALS__ = {};
    vi.mocked(save).mockResolvedValue(null);
    await exportBasicPdf();
    await exportDetailedCablePlansPdf();
    expect(save).toHaveBeenCalledTimes(2);
    expect(writeFile).not.toHaveBeenCalled();
  });

  it("odczytuje dawny autosave pojedynczego rzutu", async () => {
    const project = createEmptyProject("Odzyskany");
    vi.mocked(readAutosave).mockResolvedValueOnce({ projectJson: JSON.stringify(project), backgroundDataUrl: null, filePath: "stary.epaint", savedAt: 1 });
    await restoreAutosave();
    expect(getEditorState().tabs).toHaveLength(1);
    expect(getEditorState().project.name).toBe("Odzyskany");
    expect(getEditorState().dirty).toBe(true);
  });

  it("przywraca wiele niezapisanych zakładek z ich widokami", async () => {
    const first = createEmptyProject("Piętro 1");
    const second = createEmptyProject("Piętro 2");
    vi.mocked(readAutosave).mockResolvedValueOnce({
      version: 2,
      activeTabId: "second",
      tabs: [
        { id: "first", title: "Piętro 1", projectJson: JSON.stringify(first), backgroundDataUrl: null, filePath: "p1.epaint", zoom: 1.4, pan: { x: 10, y: 20 }, savedAt: 1 },
        { id: "second", title: "Piętro 2", projectJson: JSON.stringify(second), backgroundDataUrl: null, filePath: "p2.epaint", zoom: 2.2, pan: { x: 30, y: 40 }, savedAt: 1 },
      ],
    });
    await restoreAutosave();
    expect(getEditorState().tabs).toHaveLength(2);
    expect(getEditorState().activeTabId).toBe("second");
    expect(getEditorState().zoom).toBe(2.2);
    switchTab("first");
    expect(getEditorState().project.name).toBe("Piętro 1");
    expect(getEditorState().pan).toEqual({ x: 10, y: 20 });
    expect(getEditorState().dirty).toBe(true);
  });
});
