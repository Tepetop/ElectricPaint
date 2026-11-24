import { afterEach, describe, expect, it } from "vitest";
import { lengthInMeters } from "../domain/geometry";
import { addSymbol } from "../domain/commands";
import { createDefaultLayer, createEmptyProject } from "../domain/project";
import { isCable, isSymbol } from "../domain/types";
import {
  clickScalePoint,
  commitApplyLabelScale,
  commitApplySymbolScale,
  commitScaleAllLabels,
  commitScaleAllSymbols,
  commitMoveElementsToLayer,
  commitAddLayer,
  commitDeleteLayer,
  commitUpdateLayer,
  commitSetAllGroupsCollapsed,
  commitAddGroup,
  commitAssignSelected,
  commitAssignSelectedToCable,
  commitScaleLength,
  commitCableSegment,
  connectSymbolToCableDraft,
  cancelCable,
  deleteSelected,
  duplicateSelected,
  finishCable,
  insertCablePoint,
  getEditorState,
  getTabState,
  closeTab,
  fitView,
  markSaved,
  loadEditorProject,
  newProject,
  placeAt,
  previewCableSegment,
  redo,
  resetEditorForTests,
  selectIds,
  setActiveLayer,
  setPendingSymbol,
  setSnap,
  setPan,
  setZoom,
  switchTab,
  setTool,
  startCableSegment,
  undo,
} from "./editorStore";

describe("editor history", () => {
  afterEach(() => {
    resetEditorForTests();
  });

  it("cofanie i ponawianie wstawienia symbolu", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 100, y: 80 });
    expect(getEditorState().project.elements).toHaveLength(1);
    undo();
    expect(getEditorState().project.elements).toHaveLength(0);
    redo();
    expect(getEditorState().project.elements).toHaveLength(1);
  });

  it("duplikuje zaznaczenie z nowym oznaczeniem", () => {
    setPendingSymbol("socket-single");
    placeAt({ x: 0, y: 0 });
    selectIds([getEditorState().project.elements[0].id]);
    duplicateSelected();
    const labels = getEditorState().project.elements.map((el) => ("label" in el ? el.label : ""));
    expect(labels).toEqual(["G1", "G2"]);
  });

  it("dokłada proste odcinki i zostaje w trybie przewodu", () => {
    setTool("cable");
    startCableSegment({ x: 0, y: 0 });
    previewCableSegment({ x: 40, y: 0 });
    previewCableSegment({ x: 80, y: 0 });
    expect(getEditorState().cableDraft).toEqual([
      { x: 0, y: 0 },
      { x: 80, y: 0 },
    ]);
    commitCableSegment();
    startCableSegment({ x: 80, y: 50 });
    previewCableSegment({ x: 80, y: 50 });
    commitCableSegment();
    finishCable();
    const el = getEditorState().project.elements[0];
    expect(isCable(el)).toBe(true);
    if (!isCable(el)) return;
    expect(el.points).toEqual([
      { x: 0, y: 0 },
      { x: 80, y: 0 },
      { x: 80, y: 50 },
    ]);
    expect(getEditorState().cableDraft).toEqual([]);
    expect(getEditorState().tool).toBe("cable");
  });

  it("kładzie punkty przewodu z dokładnością 1 px", () => {
    setTool("cable");
    startCableSegment({ x: 12.4, y: 7.6 });
    previewCableSegment({ x: 40.4, y: 7.2 });
    expect(getEditorState().cableDraft).toEqual([
      { x: 12, y: 8 },
      { x: 40, y: 7 },
    ]);
  });

  it("dokłada punkt na zaznaczonym przewodzie i obsługuje cofanie", () => {
    setTool("cable");
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 80, y: 0 });
    finishCable();
    const id = getEditorState().project.elements[0].id;
    insertCablePoint(id, 0, { x: 40, y: 0 });
    const cable = getEditorState().project.elements[0];
    expect(isCable(cable)).toBe(true);
    if (!isCable(cable)) return;
    expect(cable.points).toEqual([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 80, y: 0 },
    ]);
    undo();
    const undone = getEditorState().project.elements[0];
    if (!isCable(undone)) return;
    expect(undone.points).toEqual([
      { x: 0, y: 0 },
      { x: 80, y: 0 },
    ]);
    redo();
    const redone = getEditorState().project.elements[0];
    if (!isCable(redone)) return;
    expect(redone.points).toHaveLength(3);
  });

  it("podłącza symbole do kładzionego przewodu bez duplikatów", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    placeAt({ x: 40, y: 0 });
    const [first, second] = getEditorState().project.elements.map((el) => el.id);
    setTool("cable");
    connectSymbolToCableDraft(first);
    connectSymbolToCableDraft(first);
    connectSymbolToCableDraft(second);
    expect(getEditorState().cableDraftSymbolIds).toEqual([first, second]);
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 80, y: 0 });
    finishCable();
    const cable = getEditorState().project.elements.find(isCable);
    expect(cable?.symbolIds).toEqual([first, second]);
    expect(getEditorState().cableDraftSymbolIds).toEqual([]);
  });

  it("anulowanie trasy czyści listę podłączeń", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    const id = getEditorState().project.elements[0].id;
    setTool("cable");
    connectSymbolToCableDraft(id);
    cancelCable();
    expect(getEditorState().cableDraftSymbolIds).toEqual([]);
    connectSymbolToCableDraft(id);
    setTool("select");
    expect(getEditorState().cableDraftSymbolIds).toEqual([]);
  });

  it("usunięcie symbolu usuwa go z podłączeń przewodu", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    const symbolId = getEditorState().project.elements[0].id;
    setTool("cable");
    connectSymbolToCableDraft(symbolId);
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 40, y: 0 });
    finishCable();
    selectIds([symbolId]);
    deleteSelected();
    const cable = getEditorState().project.elements.find(isCable);
    expect(cable?.symbolIds).toEqual([]);
  });
});

describe("tabs", () => {
  afterEach(() => resetEditorForTests());

  it("zachowuje osobne projekty, widoki, szkice i historie", () => {
    const firstId = getEditorState().activeTabId;
    setPendingSymbol("switch-single");
    placeAt({ x: 20, y: 20 });
    setZoom(2);
    setPan({ x: 43, y: 59 });
    setTool("scale");
    clickScalePoint({ x: 1, y: 2 });
    newProject();
    const secondId = getEditorState().activeTabId;
    expect(getEditorState().tabs).toHaveLength(2);
    expect(getEditorState().project.elements).toHaveLength(0);
    expect(getEditorState().undoDepth).toBe(0);
    setPendingSymbol("socket-single");
    placeAt({ x: 80, y: 80 });
    switchTab(firstId);
    expect(getEditorState().project.elements).toHaveLength(1);
    expect(getEditorState().zoom).toBe(2);
    expect(getEditorState().pan).toEqual({ x: 43, y: 59 });
    expect(getEditorState().scaleDraft).toEqual([{ x: 1, y: 2 }]);
    undo();
    expect(getEditorState().project.elements).toHaveLength(0);
    switchTab(secondId);
    expect(getEditorState().project.elements).toHaveLength(1);
    expect(getEditorState().undoDepth).toBe(1);
  });

  it("zapis ukończony po przełączeniu dotyczy właściwej zakładki i chroni nowsze zmiany", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 20, y: 20 });
    const firstId = getEditorState().activeTabId;
    const revision = getEditorState().editRevision;
    newProject();
    const secondId = getEditorState().activeTabId;
    markSaved(firstId, "pierwszy.epaint", revision);
    expect(getTabState(firstId)?.dirty).toBe(false);
    expect(getTabState(firstId)?.filePath).toBe("pierwszy.epaint");
    expect(getTabState(secondId)?.filePath).toBeNull();
    switchTab(firstId);
    placeAt({ x: 40, y: 20 });
    markSaved(firstId, "pierwszy.epaint", revision);
    expect(getEditorState().dirty).toBe(true);
  });

  it("dopasowuje do bieżącego rozmiaru płótna nawet przy nieaktualnym viewport", () => {
    const host = document.createElement("div");
    host.className = "canvas-wrap";
    Object.defineProperties(host, {
      clientWidth: { value: 1200 },
      clientHeight: { value: 800 },
    });
    document.body.append(host);
    try {
      expect(fitView()).toBe(true);
      expect(getEditorState().viewport).toEqual({ width: 1200, height: 800 });
      expect(getEditorState().zoom).toBeCloseTo(0.72);
    } finally {
      host.remove();
    }
  });

  it("zamknięcie ostatniej zakładki wraca do stanu bez zakładek", () => {
    const id = getEditorState().activeTabId;
    expect(closeTab(id)).toBe(true);
    expect(getEditorState().tabs).toHaveLength(0);
    expect(getEditorState().activeTabId).not.toBe(id);
    expect(getEditorState().project.elements).toHaveLength(0);
  });
});

describe("symbol scale and floor scale", () => {
  afterEach(() => {
    resetEditorForTests();
  });

  it("zaznaczony symbol i domyślna skala zmieniają się razem", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    commitApplySymbolScale(0.6);
    placeAt({ x: 40, y: 0 });
    const symbols = getEditorState().project.elements.filter(isSymbol);
    expect(symbols.map((el) => el.scale)).toEqual([0.6, 0.6]);
  });

  it("skala bez zaznaczenia nie rusza istniejących symboli", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    selectIds([]);
    commitApplySymbolScale(0.6);
    placeAt({ x: 40, y: 0 });
    const symbols = getEditorState().project.elements.filter(isSymbol);
    expect(symbols[0].scale).toBe(1);
    expect(symbols[1].scale).toBe(0.6);
  });

  it("skaluje wszystkie symbole także na ukrytej i zablokowanej warstwie w jednym kroku", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    const firstId = getEditorState().project.elements[0].id;
    commitAddLayer();
    placeAt({ x: 40, y: 0 });
    const secondLayer = getEditorState().activeLayerId;
    commitMoveElementsToLayer([getEditorState().project.elements[1].id], secondLayer);
    commitApplySymbolScale(1.4);
    commitUpdateLayer(secondLayer, { visible: false, locked: true });
    selectIds([firstId]);
    const depth = getEditorState().undoDepth;
    commitScaleAllSymbols(0.7);
    expect(getEditorState().undoDepth).toBe(depth + 1);
    expect(getEditorState().project.elements.filter(isSymbol).map((el) => el.scale)).toEqual([0.7, 0.7]);
    expect(getEditorState().project.defaultSymbolScale).toBe(0.7);
    undo();
    expect(getEditorState().project.elements.filter(isSymbol).map((el) => el.scale)).toEqual([1, 1.4]);
    expect(getEditorState().project.defaultSymbolScale).toBe(1.4);
  });

  it("skala opisu jest niezależna od skali symbolu", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    commitApplySymbolScale(2);
    commitApplyLabelScale(1.5);
    placeAt({ x: 40, y: 0 });
    const symbols = getEditorState().project.elements.filter(isSymbol);
    expect(symbols.map((el) => el.scale)).toEqual([2, 2]);
    expect(symbols.map((el) => el.labelScale)).toEqual([1.5, 1.5]);
    expect(getEditorState().project.defaultLabelScale).toBe(1.5);
    selectIds([]);
    commitScaleAllLabels(0.8);
    expect(getEditorState().project.elements.filter(isSymbol).map((el) => el.scale)).toEqual([2, 2]);
    expect(getEditorState().project.elements.filter(isSymbol).map((el) => el.labelScale)).toEqual([0.8, 0.8]);
  });

  it("nie zapisuje niepoprawnej ani niezmienionej skali", () => {
    const depth = getEditorState().undoDepth;
    for (const value of [0, -1, NaN, Infinity, 1]) commitScaleAllSymbols(value);
    expect(getEditorState().undoDepth).toBe(depth);
    expect(getEditorState().dirty).toBe(false);
  });

  it("szkic skali nie zmienia długości przed zatwierdzeniem i ma dokładność 1 px", () => {
    setTool("scale");
    setSnap(false);
    clickScalePoint({ x: 0, y: 0 });
    clickScalePoint({ x: 0.4, y: 0 });
    expect(getEditorState().scaleDraft).toHaveLength(1);
    clickScalePoint({ x: 12.6, y: 0 });
    expect(getEditorState().project.scaleReference).toBeNull();
    expect(getEditorState().scaleDraft).toEqual([{ x: 0, y: 0 }, { x: 13, y: 0 }]);
    expect(getEditorState().dirty).toBe(false);
    commitScaleLength(0);
    expect(getEditorState().project.scaleReference).toBeNull();
    commitScaleLength(0.9);
    expect(getEditorState().project.scaleReference).toEqual({
      x1: 0,
      y1: 0,
      x2: 13,
      y2: 0,
      lengthM: 0.9,
    });
    expect(getEditorState().scaleDraft).toEqual([]);
  });

  it("zachowuje przeliczenie długości przewodu do zatwierdzenia nowego odcinka", () => {
    setTool("scale");
    clickScalePoint({ x: 0, y: 0 });
    clickScalePoint({ x: 100, y: 0 });
    commitScaleLength(1);
    const points = [{ x: 0, y: 0 }, { x: 50, y: 0 }];
    expect(lengthInMeters(points, getEditorState().project.scaleReference)).toBe(0.5);
    clickScalePoint({ x: 0, y: 0 });
    clickScalePoint({ x: 50, y: 0 });
    expect(lengthInMeters(points, getEditorState().project.scaleReference)).toBe(0.5);
    commitScaleLength(1);
    expect(lengthInMeters(points, getEditorState().project.scaleReference)).toBe(1);
  });
});

describe("layers and groups", () => {
  afterEach(() => resetEditorForTests());

  it("przenosi zaznaczone elementy na ukrytą warstwę i usuwa je z zaznaczenia", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 10, y: 10 });
    const id = getEditorState().project.elements[0].id;
    const originalLayerId = getEditorState().project.elements[0].layerId;
    commitAddLayer();
    const target = getEditorState().activeLayerId;
    commitUpdateLayer(target, { visible: false, locked: true });
    setActiveLayer(getEditorState().project.layers[0].id);
    selectIds([id]);
    const depth = getEditorState().undoDepth;
    commitMoveElementsToLayer([id], target);
    expect(getEditorState().project.elements[0].layerId).toBe(target);
    expect(getEditorState().selectedIds).toEqual([]);
    selectIds([id]);
    expect(getEditorState().selectedIds).toEqual([]);
    expect(getEditorState().undoDepth).toBe(depth + 1);
    undo();
    expect(getEditorState().project.elements[0].layerId).toBe(originalLayerId);
    expect(getEditorState().selectedIds).toEqual([]);
  });

  it("nowa zakładka chowa grupy, a utworzenie grupy je pokazuje", () => {
    expect(getEditorState().groupsHidden).toBe(true);
    newProject();
    expect(getEditorState().groupsHidden).toBe(true);
    commitAddGroup();
    expect(getEditorState().groupsHidden).toBe(false);
  });

  it("dodanie zaznaczonych czyści zaznaczenie", () => {
    setPendingSymbol("switch-single");
    placeAt({ x: 10, y: 10 });
    const symbolId = getEditorState().project.elements[0].id;
    commitAddGroup();
    selectIds([symbolId]);
    commitAssignSelected(getEditorState().project.groups[0].id);
    expect(getEditorState().selectedIds).toEqual([]);

    setTool("cable");
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 40, y: 0 });
    finishCable();
    const cable = getEditorState().project.elements.find(isCable);
    if (!cable) throw new Error("brak przewodu");
    selectIds([symbolId, cable.id]);
    commitAssignSelectedToCable(cable.id);
    expect(getEditorState().selectedIds).toEqual([]);
  });

  it("zbiorcze zwinięcie grup tworzy tylko jeden krok", () => {
    commitAddGroup();
    commitAddGroup();
    const depth = getEditorState().undoDepth;
    commitSetAllGroupsCollapsed(true);
    expect(getEditorState().project.groups.every((group) => group.collapsed)).toBe(true);
    expect(getEditorState().undoDepth).toBe(depth + 1);
    commitSetAllGroupsCollapsed(true);
    expect(getEditorState().undoDepth).toBe(depth + 1);
    undo();
    expect(getEditorState().project.groups.every((group) => !group.collapsed)).toBe(true);
  });
});

describe("automatic layers", () => {
  afterEach(() => resetEditorForTests());

  function layerId(name: string): string {
    const layer = getEditorState().project.layers.find((item) => item.name === name);
    if (!layer) throw new Error(`missing layer: ${name}`);
    return layer.id;
  }

  it("creates six named layers on each new drawing", () => {
    expect(getEditorState().project.layers.map((layer) => layer.name)).toEqual(["Gniazda", "Wypusty", "Oświetlenie", "Łączniki", "Przewody", "Inne"]);
    newProject();
    expect(getEditorState().project.layers.map((layer) => layer.name)).toEqual(["Gniazda", "Wypusty", "Oświetlenie", "Łączniki", "Przewody", "Inne"]);
  });

  it("routes symbols, cables and text independently of the active layer", () => {
    setActiveLayer(layerId("Inne"));
    for (const kind of ["socket-single", "switch-single", "wall-light", "ground", "outlet-single-phase"] as const) {
      setPendingSymbol(kind);
      placeAt({ x: 10, y: 10 });
    }
    expect(getEditorState().project.elements.map((element) => element.layerId)).toEqual([
      layerId("Gniazda"), layerId("Łączniki"), layerId("Oświetlenie"), layerId("Inne"), layerId("Wypusty"),
    ]);
    expect(getEditorState().project.elements.slice(-1)[0]).toMatchObject({ type: "symbol", label: "W1" });
    setTool("cable");
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 20, y: 0 });
    finishCable();
    expect(getEditorState().project.elements.slice(-1)[0]?.layerId).toBe(layerId("Przewody"));
    setTool("text");
    placeAt({ x: 30, y: 0 });
    expect(getEditorState().project.elements.slice(-1)[0]?.layerId).toBe(layerId("Inne"));
  });

  it("falls back to the active layer after renaming, then routes by the restored name", () => {
    const switchesId = layerId("Łączniki");
    const socketsId = layerId("Gniazda");
    setActiveLayer(socketsId);
    commitUpdateLayer(switchesId, { name: "Łączniki światła" });
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    expect(getEditorState().project.elements[0].layerId).toBe(socketsId);
    commitUpdateLayer(switchesId, { name: "Łączniki" });
    placeAt({ x: 20, y: 0 });
    expect(getEditorState().project.elements[1].layerId).toBe(switchesId);
  });

  it("falls back after removing the cable layer and respects target visibility and locks", () => {
    const cableId = layerId("Przewody");
    const otherId = layerId("Inne");
    setActiveLayer(otherId);
    commitDeleteLayer(cableId, { type: "delete-elements" });
    setTool("cable");
    startCableSegment({ x: 0, y: 0 });
    startCableSegment({ x: 20, y: 0 });
    finishCable();
    expect(getEditorState().project.elements[0].layerId).toBe(otherId);
    commitUpdateLayer(layerId("Gniazda"), { locked: true });
    setPendingSymbol("socket-single");
    placeAt({ x: 40, y: 0 });
    expect(getEditorState().project.elements).toHaveLength(1);
    commitUpdateLayer(layerId("Gniazda"), { locked: false, visible: false });
    placeAt({ x: 40, y: 0 });
    expect(getEditorState().project.elements).toHaveLength(1);
  });

  it("leaves layers of previously saved projects unchanged", () => {
    let legacy = { ...createEmptyProject("Stary"), layers: [createDefaultLayer("Warstwa 1")] };
    legacy = addSymbol(legacy, { kind: "socket-single", layerId: legacy.layers[0].id, x: 10, y: 10 });
    loadEditorProject(legacy, null, "stary.epaint");
    expect(getEditorState().project.layers.map((layer) => layer.name)).toEqual(["Warstwa 1"]);
    expect(getEditorState().project.elements[0]).toEqual(legacy.elements[0]);
    setPendingSymbol("switch-single");
    placeAt({ x: 0, y: 0 });
    expect(getEditorState().project.elements[1].layerId).toBe(legacy.layers[0].id);
  });
});
