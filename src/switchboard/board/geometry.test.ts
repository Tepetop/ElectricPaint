import { describe, expect, it } from "vitest";
import { emptyProject } from "../model/catalog";
import {
  DEVICE_HEIGHT_MM,
  MAX_BOARD_SCALE,
  MIN_BOARD_SCALE,
  MODULE_MM,
  PX_PER_MM,
  boardSizePx,
  computeLayout,
  fitBoardView,
  hitTestEmptyModule,
  zoomAtPoint,
} from "./geometry";

describe("boardSizePx", () => {
  it("liczy piksele sceny z układu, łącznie z legendą", () => {
    const project = emptyProject();
    const layout = computeLayout(project);
    expect(boardSizePx(project)).toEqual({
      width: layout.totalWidthMm * PX_PER_MM,
      height: layout.totalHeightMm * PX_PER_MM,
    });
    expect(layout.totalHeightMm).toBeGreaterThan(layout.enclosureHeightMm);
  });
});

describe("fitBoardView", () => {
  const board = { width: 560, height: 1180 };

  it("mieści całą scenę w planszy z marginesem i centruje", () => {
    const viewport = { width: 800, height: 600 };
    const view = fitBoardView(viewport, board);
    expect(view).not.toBeNull();
    expect(view!.scale).toBeCloseTo(Math.min(800 / 560, 600 / 1180) * 0.96);
    expect(view!.scale).toBeGreaterThanOrEqual(MIN_BOARD_SCALE);
    expect(view!.scale).toBeLessThanOrEqual(MAX_BOARD_SCALE);
    expect(board.width * view!.scale).toBeLessThanOrEqual(viewport.width);
    expect(board.height * view!.scale).toBeLessThanOrEqual(viewport.height);
    expect(view!.pan.x).toBeCloseTo((viewport.width - board.width * view!.scale) / 2);
    expect(view!.pan.y).toBeCloseTo((viewport.height - board.height * view!.scale) / 2);
  });

  it("obcina skalę do zakresu 0,35–3", () => {
    expect(fitBoardView({ width: 80, height: 80 }, { width: 2000, height: 2000 })!.scale).toBe(
      MIN_BOARD_SCALE,
    );
    expect(fitBoardView({ width: 4000, height: 4000 }, { width: 100, height: 100 })!.scale).toBe(
      MAX_BOARD_SCALE,
    );
  });

  it("pomija dopasowanie, gdy plansza nie ma jeszcze wymiarów", () => {
    expect(fitBoardView({ width: 0, height: 0 }, board)).toBeNull();
    expect(fitBoardView({ width: 8, height: 600 }, board)).toBeNull();
  });
});

describe("zoomAtPoint", () => {
  it("zostawia punkt świata pod kursorem po zmianie skali", () => {
    const pan = { x: 40, y: 30 };
    const scale = 0.8;
    const point = { x: 220, y: 160 };
    const world = {
      x: (point.x - pan.x) / scale,
      y: (point.y - pan.y) / scale,
    };
    const nextScale = 1.2;
    const nextPan = zoomAtPoint(pan, scale, nextScale, point);
    expect(nextPan.x + world.x * nextScale).toBeCloseTo(point.x);
    expect(nextPan.y + world.y * nextScale).toBeCloseTo(point.y);
  });
});

describe("hitTestEmptyModule", () => {
  it("zwraca pusty moduł pod kursorem i pomija zajęte oraz obszar poza szyną", () => {
    const project = emptyProject();
    project.devices = [{
      id: "d1",
      kind: "mcb",
      row: 0,
      startModule: 0,
      widthModules: 2,
      label: "",
    }];
    const layout = computeLayout(project);
    const y = layout.deviceY(0) + DEVICE_HEIGHT_MM / 2;

    expect(hitTestEmptyModule(project, layout, layout.moduleX(0) + MODULE_MM / 2, y)).toBeNull();
    expect(hitTestEmptyModule(project, layout, layout.moduleX(2) + MODULE_MM / 2, y)).toEqual({
      row: 0,
      startModule: 2,
    });
    expect(hitTestEmptyModule(project, layout, layout.moduleX(0) + MODULE_MM / 2, layout.deviceY(1) + DEVICE_HEIGHT_MM / 2)).toEqual({
      row: 1,
      startModule: 0,
    });
    expect(hitTestEmptyModule(project, layout, 0, y)).toBeNull();
    expect(hitTestEmptyModule(project, layout, layout.moduleX(0), layout.legendStartY + 4)).toBeNull();
  });
});
