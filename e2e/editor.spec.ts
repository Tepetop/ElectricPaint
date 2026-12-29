import { expect, test, type Download, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import {
  DEVICE_HEIGHT_MM,
  MODULE_MM,
  PX_PER_MM,
  computeLayout,
} from "../src/switchboard/board/geometry";

async function openInspectorTab(page: Page, name: string) {
  await page.locator(".right-panel").getByRole("tab", { name }).click();
}

async function openPdfExport(page: Page, name: string) {
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  await page.getByRole("menuitem", { name }).click();
}

async function chooseSymbol(page: Page, group: string, name: string) {
  await page.getByRole("button", { name: group, exact: true }).click();
  await page.getByRole("button", { name, exact: true }).click();
}

test("import, symbole, grupa, trasa, warstwy i eksport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "ElectricPaint" })).toBeVisible();
  await page.getByRole("button", { name: "Przykład" }).click();
  await expect(page.getByText("Warstwa:")).toBeVisible();
  expect(await page.evaluate(() => {
    const project = window.__ep!.getEditorState().project;
    const names = new Map(project.layers.map((layer) => [layer.id, layer.name]));
    return {
      layers: project.layers.map((layer) => layer.name),
      assignments: project.elements.map((element) => names.get(element.layerId)),
    };
  })).toEqual({
    layers: ["Gniazda", "Wypusty", "Oświetlenie", "Łączniki", "Przewody", "Inne"],
    assignments: ["Łączniki", "Oświetlenie", "Gniazda", "Przewody"],
  });

  await chooseSymbol(page, "Łączniki", "Łącznik schodowy IP20");
  await page.evaluate(() => {
    window.__ep?.placeAt({ x: 520, y: 220 });
    const created = window.__ep?.getEditorState().project.elements.at(-1);
    if (created) window.__ep?.selectIds([created.id]);
  });
  await expect(page.getByText("Oznaczenie").first()).toBeVisible();

  await openInspectorTab(page, "Grupy");
  await page.getByRole("button", { name: "Nowa grupa" }).click();
  await page.getByRole("button", { name: "Dodaj zaznaczone" }).first().click();
  await expect(page.getByText(/Łączniki:.*L2/)).toBeVisible();

  await page.getByRole("button", { name: "Przewód" }).click();
  await page.evaluate(() => {
    window.__ep?.setTool("cable");
    window.__ep?.placeAt({ x: 200, y: 780 });
    window.__ep?.placeAt({ x: 480, y: 780 });
    window.__ep?.finishCable();
  });
  await openInspectorTab(page, "Trasy");
  await expect(page.getByText("Legenda tras")).toBeVisible();

  await openInspectorTab(page, "Warstwy");
  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(page.locator('input[value="Warstwa 7"]')).toBeVisible();

  await expect(page.getByRole("button", { name: "Eksport PNG" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Eksport PDF" })).toHaveCount(0);
  await page.getByRole("button", { name: "PDF", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF wydruk podstawowy" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF wydruk rozszerzony" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF szczegółowe rzuty" })).toBeVisible();
  await page.keyboard.press("Escape");

  const downloadProject = page.waitForEvent("download");
  await page.getByRole("button", { name: "Zapisz", exact: true }).click();
  const projectFile = await downloadProject;
  const path = await projectFile.path();
  expect(projectFile.suggestedFilename()).toMatch(/\.epaint$/);

  await page.getByRole("button", { name: "Nowy", exact: true }).click();
  await page.getByTestId("open-project").setInputFiles(path);
  await openInspectorTab(page, "Trasy");
  await expect(page.getByText("Oświetlenie salon")).toBeVisible();
});

test("zakładki, ponowne numerowanie grup i dopasowanie widoku", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".tab-bar").getByRole("tab")).toHaveCount(0);
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".tab-bar").getByRole("tab")).toHaveCount(1);
  await chooseSymbol(page, "Łączniki", "Łącznik schodowy IP20");
  await page.evaluate(() => window.__ep?.placeAt({ x: 100, y: 100 }));
  await page.getByRole("button", { name: "Nowy", exact: true }).click();
  await expect(page.locator(".tab-bar").getByRole("tab")).toHaveCount(2);
  expect(await page.evaluate(() => window.__ep?.getEditorState().project.elements.length)).toBe(0);

  await chooseSymbol(page, "Gniazda", "Gniazdo wtykowe IP20");
  await page.evaluate(() => window.__ep?.placeAt({ x: 200, y: 200 }));
  await page.getByRole("tab", { name: /Nowy rzut 1/ }).click();
  expect(await page.evaluate(() => {
    const element = window.__ep?.getEditorState().project.elements[0];
    return element?.type === "symbol" ? element.kind : null;
  })).toBe("switch-stair");

  await openInspectorTab(page, "Grupy");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Nowa grupa" }).click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Usuń grupę" }).first().click();
  await page.getByRole("button", { name: "Nowa grupa" }).click();
  await expect(page.locator(".group-item input").first()).toHaveValue("S1");

  await page.getByRole("tab", { name: /Nowy rzut 2/ }).click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.getByRole("button", { name: "Dopasuj" }).click();
  const fit = await page.evaluate(() => {
    const host = document.querySelector<HTMLElement>(".canvas-wrap")!;
    const state = window.__ep!.getEditorState();
    return { actual: state.zoom, expected: Math.min(host.clientWidth / state.project.canvas.width, host.clientHeight / state.project.canvas.height) * 0.96 };
  });
  expect(fit.actual).toBeCloseTo(fit.expected, 4);
});

test("wybór wielu symboli i wspólna zmiana warstwy", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
    window.__ep!.placeAt({ x: 240, y: 100 });
  });
  await page.getByRole("button", { name: "Wybór wielu" }).click();
  await expect(page.getByRole("button", { name: "Wybór wielu" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Wyczyść zaznaczenie (1)" }).click();

  async function clickSymbol(x: number) {
    const canvas = await page.locator(".stage-host canvas").first().boundingBox();
    if (!canvas) throw new Error("Brak płótna");
    const { zoom, pan } = await page.evaluate(() => window.__ep!.getEditorState());
    await page.mouse.click(canvas.x + pan.x + (x + 24) * zoom, canvas.y + pan.y + 124 * zoom);
  }

  await clickSymbol(100);
  await clickSymbol(240);
  await expect(page.getByText("Zaznaczono 2 elementów.")).toBeVisible();
  await clickSymbol(100);
  expect(await page.evaluate(() => window.__ep!.getEditorState().selectedIds.length)).toBe(1);
  await clickSymbol(100);
  await page.getByRole("combobox", { name: "Warstwa" }).selectOption({ label: "Gniazda" });
  expect(await page.evaluate(() => {
    const project = window.__ep!.getEditorState().project;
    const target = project.layers.find((layer) => layer.name === "Gniazda")?.id;
    return project.elements.map((element) => element.layerId === target);
  })).toEqual([true, true]);
  await page.getByRole("button", { name: "Cofnij" }).click();
  expect(await page.evaluate(() => {
    const project = window.__ep!.getEditorState().project;
    const original = project.layers.find((layer) => layer.name === "Łączniki")?.id;
    return project.elements.every((element) => element.layerId === original);
  })).toBe(true);
});

test("eksport PDF zachowuje polskie znaki i dzieli tabelę symboli na strony", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Przykład" }).click();
  await chooseSymbol(page, "Gniazda", "Gniazdo wtykowe podwójne IP20");
  await page.evaluate(() => {
    for (let index = 0; index < 40; index++) {
      window.__ep!.placeAt({ x: 100 + (index % 10) * 80, y: 100 + Math.floor(index / 10) * 70 });
    }
    window.__ep!.selectIds([window.__ep!.getEditorState().project.elements.at(-1)!.id]);
  });
  await page.getByRole("textbox", { name: "Opis" }).fill("Żółć, łącznik i oświetlenie przy wejściu do kuchni oraz salonu.");

  const downloads: Download[] = [];
  const bothDownloads = new Promise<void>((resolve) => {
    page.on("download", (download) => {
      downloads.push(download);
      if (downloads.length >= 2) resolve();
    });
  });
  await openPdfExport(page, "Zapisz do PDF wydruk rozszerzony");
  await bothDownloads;
  const planDownload = downloads.find((item) => item.suggestedFilename().endsWith("-rzut.pdf"));
  const descriptionDownload = downloads.find((item) => item.suggestedFilename().endsWith("-opis.pdf"));
  if (!planDownload || !descriptionDownload) {
    throw new Error(`Oczekiwano plików -rzut.pdf i -opis.pdf, otrzymano: ${downloads.map((item) => item.suggestedFilename()).join(", ")}`);
  }

  const planPdf = await getDocument({ data: new Uint8Array(await readFile(await planDownload.path()!)) }).promise;
  expect(planPdf.numPages).toBe(1);
  const planText = await (await planPdf.getPage(1)).getTextContent();
  const planPageText = planText.items.map((item) => "str" in item ? item.str : "").join(" ");
  expect(
    planPageText.includes("Lista symboli") ||
    planPageText.includes("Zestawienie symboli") ||
    planPageText.includes("Lista przewodów"),
  ).toBe(false);

  const pdf = await getDocument({ data: new Uint8Array(await readFile(await descriptionDownload.path()!)) }).promise;
  expect(pdf.numPages).toBeGreaterThanOrEqual(4);
  const firstPageText = await (await pdf.getPage(1)).getTextContent();
  expect(firstPageText.items.map((item) => "str" in item ? item.str : "").join(" ")).toContain("Lista symboli");

  const symbolTexts: string[] = [];
  const countTexts: string[] = [];
  const cableTexts: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const text = await (await pdf.getPage(number)).getTextContent();
    const pageText = text.items.map((item) => "str" in item ? item.str : "").join(" ");
    expect(
      pageText.includes("Lista symboli") ||
      pageText.includes("Zestawienie symboli") ||
      pageText.includes("Lista przewodów"),
    ).toBe(true);
    if (pageText.includes("Lista symboli")) {
      expect(pageText).toContain("Oznaczenie");
      symbolTexts.push(pageText);
    } else if (pageText.includes("Zestawienie symboli")) {
      expect(pageText).toContain("Ilość");
      countTexts.push(pageText);
    } else {
      cableTexts.push(pageText);
    }
  }
  expect(symbolTexts.join(" ")).toContain("Łącznik jednobiegunowy");
  expect(symbolTexts.join(" ")).toContain("Żółć, łącznik i oświetlenie");
  expect(symbolTexts.at(-1)).toContain("G41");
  expect(countTexts.join(" ")).toContain("Gniazdo wtykowe podwójne IP20");
  expect(countTexts.join(" ")).toContain("40");
  expect(cableTexts.length).toBeGreaterThan(0);
  expect(cableTexts.join(" ")).toContain("Oświetlenie salon");
});

async function readPdf(download: Download) {
  return getDocument({ data: new Uint8Array(await readFile(await download.path()!)) }).promise;
}

async function pageHasDescriptionTables(pdf: Awaited<ReturnType<typeof getDocument>["promise"]>, pageNumber: number) {
  const text = await (await pdf.getPage(pageNumber)).getTextContent();
  const pageText = text.items.map((item) => "str" in item ? item.str : "").join(" ");
  return pageText.includes("Lista symboli") || pageText.includes("Zestawienie symboli") || pageText.includes("Lista przewodów");
}

async function placeTwoCablesWithSymbols(page: Page) {
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
    window.__ep!.setPendingSymbol("socket-single");
    window.__ep!.placeAt({ x: 260, y: 100 });
    window.__ep!.setTool("cable");
    window.__ep!.placeAt({ x: 80, y: 220 });
    window.__ep!.placeAt({ x: 180, y: 220 });
    window.__ep!.finishCable();
    window.__ep!.placeAt({ x: 80, y: 300 });
    window.__ep!.placeAt({ x: 280, y: 300 });
    window.__ep!.finishCable();
  });
  const ids = await page.evaluate(() => {
    const elements = window.__ep!.getEditorState().project.elements;
    return {
      symbols: elements.filter((element) => element.type === "symbol").map((element) => element.id),
      cables: elements.filter((element) => element.type === "cable").map((element) => element.id),
    };
  });
  await page.evaluate(({ cableId, symbolId }) => window.__ep!.selectIds([cableId, symbolId]), {
    cableId: ids.cables[0]!,
    symbolId: ids.symbols[0]!,
  });
  await openInspectorTab(page, "Właściwości");
  await page.getByRole("button", { name: "Dodaj zaznaczone" }).click();
  await page.evaluate(({ cableId, symbolId }) => window.__ep!.selectIds([cableId, symbolId]), {
    cableId: ids.cables[1]!,
    symbolId: ids.symbols[1]!,
  });
  await page.getByRole("button", { name: "Dodaj zaznaczone" }).click();
}

test("wydruk podstawowy zapisuje jeden plik -rzut.pdf", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Przykład" }).click();
  const downloads: Download[] = [];
  page.on("download", (download) => downloads.push(download));
  const first = page.waitForEvent("download");
  await openPdfExport(page, "Zapisz do PDF wydruk podstawowy");
  const planDownload = await first;
  expect(planDownload.suggestedFilename()).toMatch(/-rzut\.pdf$/);
  await expect.poll(() => downloads.length).toBe(1);
  expect(downloads[0]!.suggestedFilename().endsWith("-opis.pdf")).toBe(false);

  const planPdf = await readPdf(planDownload);
  expect(planPdf.numPages).toBe(1);
  expect(await pageHasDescriptionTables(planPdf, 1)).toBe(false);
});

test("szczegółowe rzuty: dwa przewody dają dwie strony", async ({ page }) => {
  await page.goto("/");
  await placeTwoCablesWithSymbols(page);
  const downloadPromise = page.waitForEvent("download");
  await openPdfExport(page, "Zapisz do PDF szczegółowe rzuty");
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/-szczegolowe-rzuty\.pdf$/);
  const pdf = await readPdf(download);
  expect(pdf.numPages).toBe(2);
  expect(await pageHasDescriptionTables(pdf, 1)).toBe(false);
  expect(await pageHasDescriptionTables(pdf, 2)).toBe(false);
});

test("przykład: szczegółowe rzuty mają jedną stronę", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Przykład" }).click();
  const downloadPromise = page.waitForEvent("download");
  await openPdfExport(page, "Zapisz do PDF szczegółowe rzuty");
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/-szczegolowe-rzuty\.pdf$/);
  const pdf = await readPdf(download);
  expect(pdf.numPages).toBe(1);
  expect(await pageHasDescriptionTables(pdf, 1)).toBe(false);
});

test("schowanie przewodów zmniejsza liczbę stron szczegółowych rzutów", async ({ page }) => {
  await page.goto("/");
  await placeTwoCablesWithSymbols(page);
  await openInspectorTab(page, "Trasy");
  const legend = page.locator(".right-panel .section").filter({ hasText: "Legenda tras" });
  await legend.getByRole("button", { name: "Schowaj" }).first().click();

  const oneHidden = page.waitForEvent("download");
  await openPdfExport(page, "Zapisz do PDF szczegółowe rzuty");
  expect((await readPdf(await oneHidden)).numPages).toBe(1);

  await legend.getByRole("button", { name: "Schowaj" }).click();
  const noneVisible = page.waitForEvent("download");
  await openPdfExport(page, "Zapisz do PDF szczegółowe rzuty");
  expect((await readPdf(await noneVisible)).numPages).toBe(1);
});

test("moduł rozdzielnicy nie ma przycisków zapisu PDF rzutów", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await page.getByRole("button", { name: "Projektowanie rozdzielnicy" }).click();
  await expect(page.getByTestId("switchboard-workspace")).toBeVisible();
  await expect(page.getByRole("button", { name: "PDF", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Eksport", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "SVG", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "PNG", exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF wydruk podstawowy" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF wydruk rozszerzony" })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: "Zapisz do PDF szczegółowe rzuty" })).toHaveCount(0);
});

test("ekran startowy nie ma zakładek", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Nowy projekt" })).toBeVisible();
  await expect(page.locator(".tab-bar").getByRole("tab")).toHaveCount(0);
});

async function waitForBoardFit(page: Page) {
  await expect.poll(() => page.evaluate(() => window.__sb!.getState().needsFit)).toBe(false);
}

async function scaledBoardPoint(page: Page, x: number, y: number) {
  const scale = await page.evaluate(() => window.__sb!.getState().scale);
  return { x: x * scale, y: y * scale };
}

async function clickEmptyModule(page: Page, row: number, startModule: number) {
  const project = await page.evaluate(() => window.__sb!.getState().history.present);
  const layout = computeLayout(project);
  const xPx = (layout.moduleX(startModule) + MODULE_MM / 2) * PX_PER_MM;
  const yPx = (layout.deviceY(row) + DEVICE_HEIGHT_MM / 2) * PX_PER_MM;
  const board = page.getByTestId("switchboard-workspace").locator(".board-svg");
  await board.click({ position: await scaledBoardPoint(page, xPx, yPx) });
}

test("moduł projektowania rozdzielnicy i powrót do rzutów", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
  });
  expect(await page.evaluate(() => window.__ep!.getEditorState().project.elements.length)).toBe(1);

  await page.getByRole("button", { name: "Projektowanie rozdzielnicy" }).click();
  await expect(page.getByTestId("switchboard-workspace")).toBeVisible();
  await waitForBoardFit(page);
  await expect(page.getByText("Katalog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Wybór aparatu" })).toHaveCount(0);

  await page.evaluate(() => {
    window.__sb!.dispatch({ type: "ADD_DEVICE", kind: "mcb", row: 0, startModule: 0 });
  });
  await expect(page.getByRole("heading", { name: "Wyłącznik nadprądowy" })).toBeVisible();
  await page.getByRole("textbox", { name: "Opis obwodu" }).fill("Gniazda kuchnia");
  expect(await page.evaluate(() => window.__sb!.getState().history.present.devices[0]!.label)).toBe("Gniazda kuchnia");

  await page.getByRole("button", { name: "Rzuty instalacji" }).click();
  expect(await page.evaluate(() => window.__ep!.getEditorState().project.elements.length)).toBe(1);

  await page.getByRole("button", { name: "Projektowanie rozdzielnicy" }).click();
  expect(await page.evaluate(() => window.__sb!.getState().history.present.devices[0]!.label)).toBe("Gniazda kuchnia");
});

test("wybór modelu RCD przed wstawieniem i po nim, zapis oraz eksport", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await page.getByRole("button", { name: "Projektowanie rozdzielnicy" }).click();
  await waitForBoardFit(page);
  const workspace = page.getByTestId("switchboard-workspace");
  const board = workspace.locator(".board-svg");
  await clickEmptyModule(page, 0, 0);
  await expect(workspace.getByRole("heading", { name: "Wybór aparatu" })).toBeVisible();
  await workspace.getByRole("combobox", { name: "Kategoria urządzenia" }).selectOption("rcd");
  await workspace.getByRole("combobox", { name: "Producent" }).selectOption("Hager");
  await workspace.getByRole("textbox", { name: "Nazwa, seria, model" }).fill("CDA440J");
  await workspace.getByRole("button", { name: /CDA440J/ }).click();
  await expect(board.locator('[data-model="CDA440J"]')).toBeVisible();
  expect(await page.evaluate(() => window.__sb!.getState().history.present.devices[0].startModule)).toBe(0);
  const manufacturer = workspace.getByRole("combobox", { name: "Producent" });
  const model = workspace.getByRole("combobox", { name: "Model" });
  await expect(manufacturer).toHaveValue("Hager");
  await expect(model).toHaveValue("CDA440J");
  await workspace.getByRole("textbox", { name: "Opis obwodu" }).fill("Piętro");
  await manufacturer.selectOption("Schneider Electric");
  await model.selectOption("A9Z21263");
  await expect(board.locator('[data-model="A9Z21263"]')).toBeVisible();
  await expect(board).toContainText("Schneider Electric A9Z21263 · RCD 2P 63A 30mA typ A");

  async function download(name: string) {
    const file = page.waitForEvent("download");
    if (name === "SVG" || name === "PNG") {
      await workspace.getByRole("button", { name: "Eksport", exact: true }).click();
      await workspace.getByRole("menuitem", { name, exact: true }).click();
    } else {
      await workspace.getByRole("button", { name, exact: true }).click();
    }
    return (await file).path();
  }
  const json = await download("Zapisz");
  await workspace.getByRole("button", { name: "Usuń" }).click();
  await workspace.getByTestId("open-board-json").setInputFiles(json);
  await expect(board.locator('[data-model="A9Z21263"]')).toBeVisible();
  const lastLine = board.locator("text").last();
  expect(await lastLine.evaluate(el =>
    el.getBoundingClientRect().bottom < el.closest("svg")!.getBoundingClientRect().bottom
  )).toBe(true);
  const svg = await readFile(await download("SVG"), "utf8");
  expect(svg).toContain('data-model="A9Z21263"');
  expect(svg).toContain("Piętro");
  expect(svg).not.toContain("CDA440J");
  const png = await readFile(await download("PNG"));
  expect(png.subarray(1, 4).toString()).toBe("PNG");
});

test("plansza rozdzielnicy centruje widok i zoomuje względem kursora", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await page.getByRole("button", { name: "Projektowanie rozdzielnicy" }).click();
  const workspace = page.getByTestId("switchboard-workspace");
  await expect(workspace).toBeVisible();
  await waitForBoardFit(page);

  const viewport = workspace.locator(".sb-board-viewport");
  const board = workspace.locator(".board-svg");
  const viewportBox = await viewport.boundingBox();
  const boardBox = await board.boundingBox();
  if (!viewportBox || !boardBox) throw new Error("Brak planszy rozdzielnicy");
  expect(Math.abs(boardBox.x + boardBox.width / 2 - (viewportBox.x + viewportBox.width / 2))).toBeLessThan(3);
  expect(Math.abs(boardBox.y + boardBox.height / 2 - (viewportBox.y + viewportBox.height / 2))).toBeLessThan(3);

  const before = await page.evaluate(() => window.__sb!.getState());
  const cursor = {
    x: viewportBox.x + viewportBox.width * 0.35,
    y: viewportBox.y + viewportBox.height * 0.4,
  };
  const local = { x: cursor.x - viewportBox.x, y: cursor.y - viewportBox.y };
  const world = {
    x: (local.x - before.pan.x) / before.scale,
    y: (local.y - before.pan.y) / before.scale,
  };
  await page.mouse.move(cursor.x, cursor.y);
  await page.mouse.wheel(0, -120);
  await expect.poll(() => page.evaluate(() => window.__sb!.getState().scale)).toBeGreaterThan(before.scale);
  const after = await page.evaluate(() => window.__sb!.getState());
  expect(Math.abs(after.pan.x + world.x * after.scale - local.x)).toBeLessThan(1);
  expect(Math.abs(after.pan.y + world.y * after.scale - local.y)).toBeLessThan(1);
});

test("Esc czyści zaznaczenie", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
  });
  expect(await page.evaluate(() => window.__ep!.getEditorState().selectedIds.length)).toBe(1);
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => window.__ep!.getEditorState().selectedIds)).toEqual([]);
});

test("przeciągnięcie etykiety zostawia pobliski offset", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
    window.__ep!.setTool("select");
  });
  const canvas = await page.locator(".stage-host canvas").first().boundingBox();
  if (!canvas) throw new Error("Brak płótna");
  const { zoom, pan } = await page.evaluate(() => window.__ep!.getEditorState());
  const startX = canvas.x + pan.x + 160 * zoom;
  const startY = canvas.y + pan.y + 120 * zoom;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 6, { steps: 5 });
  await page.mouse.up();
  const offset = await page.evaluate(() => {
    const element = window.__ep!.getEditorState().project.elements[0];
    return element?.type === "symbol" ? element.labelOffset ?? null : null;
  });
  expect(offset).not.toBeNull();
  expect(Number.isInteger(offset!.x)).toBe(true);
  expect(Number.isInteger(offset!.y)).toBe(true);
  expect(Math.abs(offset!.x) + Math.abs(offset!.y)).toBeGreaterThan(0);
  expect(offset!.x).toBeGreaterThanOrEqual(4);
  expect(offset!.x).toBeLessThanOrEqual(24);
  expect(Math.abs(offset!.y)).toBeLessThanOrEqual(16);
});

async function canvasPoint(page: import("@playwright/test").Page, x: number, y: number) {
  const canvas = await page.locator(".stage-host canvas").first().boundingBox();
  if (!canvas) throw new Error("Brak płótna");
  const { zoom, pan } = await page.evaluate(() => window.__ep!.getEditorState());
  return { x: canvas.x + pan.x + x * zoom, y: canvas.y + pan.y + y * zoom };
}

test("przeciągnięcie etykiety działa przy przewodzie obok", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
    window.__ep!.setTool("cable");
    window.__ep!.placeAt({ x: 140, y: 124 });
    window.__ep!.placeAt({ x: 360, y: 124 });
    window.__ep!.finishCable();
    window.__ep!.setTool("select");
    window.__ep!.selectIds([]);
  });
  const start = await canvasPoint(page, 160, 120);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 12, start.y + 6, { steps: 5 });
  await page.mouse.up();
  const result = await page.evaluate(() => {
    const state = window.__ep!.getEditorState();
    const symbol = state.project.elements.find((element) => element.type === "symbol");
    const cable = state.project.elements.find((element) => element.type === "cable");
    return {
      offset: symbol?.type === "symbol" ? symbol.labelOffset ?? null : null,
      selectedIds: state.selectedIds,
      cableId: cable?.id ?? null,
    };
  });
  expect(result.offset).not.toBeNull();
  expect(Math.abs(result.offset!.x) + Math.abs(result.offset!.y)).toBeGreaterThan(0);
  expect(result.selectedIds).not.toContain(result.cableId);
});

test("klik w puste pole nie przesuwa symbolu ani przewodu", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setPendingSymbol("switch-single");
    window.__ep!.placeAt({ x: 100, y: 100 });
    window.__ep!.setTool("cable");
    window.__ep!.placeAt({ x: 220, y: 220 });
    window.__ep!.placeAt({ x: 360, y: 220 });
    window.__ep!.finishCable();
    window.__ep!.setTool("select");
    window.__ep!.selectIds([]);
  });
  const emptyNearSymbol = await canvasPoint(page, 102, 102);
  await page.mouse.click(emptyNearSymbol.x, emptyNearSymbol.y);
  const emptyNearCable = await canvasPoint(page, 280, 232);
  await page.mouse.click(emptyNearCable.x, emptyNearCable.y);
  const state = await page.evaluate(() => {
    const current = window.__ep!.getEditorState();
    const symbol = current.project.elements.find((element) => element.type === "symbol");
    const cable = current.project.elements.find((element) => element.type === "cable");
    return {
      symbol: symbol?.type === "symbol" ? { x: symbol.x, y: symbol.y } : null,
      cable: cable?.type === "cable" ? cable.points : null,
      selectedIds: current.selectedIds,
    };
  });
  expect(state.symbol).toEqual({ x: 100, y: 100 });
  expect(state.cable).toEqual([{ x: 220, y: 220 }, { x: 360, y: 220 }]);
  expect(state.selectedIds).toEqual([]);
});

test("klik w kreskę zaznacza przewód, a dwie pokrywające się trasy pokazują listę", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.locator(".stage-host canvas")).toBeVisible();
  await page.evaluate(() => {
    window.__ep!.setTool("cable");
    window.__ep!.placeAt({ x: 180, y: 180 });
    window.__ep!.placeAt({ x: 320, y: 180 });
    window.__ep!.finishCable();
    window.__ep!.placeAt({ x: 180, y: 180 });
    window.__ep!.placeAt({ x: 320, y: 180 });
    window.__ep!.finishCable();
    window.__ep!.setTool("select");
    window.__ep!.selectIds([]);
  });
  const onCable = await canvasPoint(page, 250, 180);
  await page.mouse.click(onCable.x, onCable.y);
  await expect(page.getByRole("menu", { name: "Wybierz przewód" })).toBeVisible();
  const ids = await page.evaluate(() => window.__ep!.getEditorState().project.elements.filter((element) => element.type === "cable").map((element) => element.id));
  expect(ids).toHaveLength(2);
  await page.getByRole("menuitem").nth(1).click();
  expect(await page.evaluate(() => window.__ep!.getEditorState().selectedIds)).toHaveLength(1);
});
