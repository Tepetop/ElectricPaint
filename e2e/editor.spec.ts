import { expect, test, type Download } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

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

  await page.getByRole("button", { name: "Łącznik schodowy IP20", exact: true }).click();
  await page.evaluate(() => {
    window.__ep?.placeAt({ x: 520, y: 220 });
    const created = window.__ep?.getEditorState().project.elements.at(-1);
    if (created) window.__ep?.selectIds([created.id]);
  });
  await expect(page.getByText("Oznaczenie").first()).toBeVisible();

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
  await expect(page.getByText("Legenda tras")).toBeVisible();

  await page.getByRole("button", { name: "Dodaj", exact: true }).click();
  await expect(page.locator('input[value="Warstwa 7"]')).toBeVisible();

  await expect(page.getByRole("button", { name: "Eksport PNG" })).toHaveCount(0);

  const downloadProject = page.waitForEvent("download");
  await page.getByRole("button", { name: "Zapisz", exact: true }).click();
  const projectFile = await downloadProject;
  const path = await projectFile.path();
  expect(projectFile.suggestedFilename()).toMatch(/\.epaint$/);

  await page.getByRole("button", { name: "Nowy", exact: true }).click();
  await page.getByTestId("open-project").setInputFiles(path);
  await expect(page.getByText("Oświetlenie salon")).toBeVisible();
});

test("zakładki, ponowne numerowanie grup i dopasowanie widoku", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await page.getByRole("button", { name: "Nowy projekt" }).click();
  await expect(page.getByRole("tab")).toHaveCount(1);
  await page.getByRole("button", { name: "Łącznik schodowy IP20", exact: true }).click();
  await page.evaluate(() => window.__ep?.placeAt({ x: 100, y: 100 }));
  await page.getByRole("button", { name: "Nowy", exact: true }).click();
  await expect(page.getByRole("tab")).toHaveCount(2);
  expect(await page.evaluate(() => window.__ep?.getEditorState().project.elements.length)).toBe(0);

  await page.getByRole("button", { name: "Gniazdo wtykowe IP20", exact: true }).click();
  await page.evaluate(() => window.__ep?.placeAt({ x: 200, y: 200 }));
  await page.getByRole("tab", { name: /Nowy rzut 1/ }).click();
  expect(await page.evaluate(() => {
    const element = window.__ep?.getEditorState().project.elements[0];
    return element?.type === "symbol" ? element.kind : null;
  })).toBe("switch-stair");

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
  await page.getByRole("button", { name: "Gniazdo wtykowe podwójne IP20", exact: true }).click();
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
  await page.getByRole("button", { name: "Eksport PDF" }).click();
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

test("ekran startowy nie ma zakładek", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Nowy projekt" })).toBeVisible();
  await expect(page.getByRole("tab")).toHaveCount(0);
});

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
  await expect(page.getByText("Katalog")).toBeVisible();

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
  const workspace = page.getByTestId("switchboard-workspace");
  const board = workspace.locator(".board-svg");
  const manufacturer = workspace.getByRole("combobox", { name: "Producent" });
  const model = workspace.getByRole("combobox", { name: "Model" });
  const rcd = workspace.getByRole("button", { name: /RCD/ });
  await rcd.click();
  await manufacturer.selectOption("Hager");
  await model.selectOption("CDA440J");
  await board.hover({ position: { x: 115, y: 145 } });
  await expect(board.locator('[data-model="CDA440J"]')).toBeVisible();
  await board.hover({ position: { x: 5, y: 145 } });
  await expect(board.locator('[data-model="CDA440J"]')).toHaveCount(0);
  await board.click({ position: { x: 115, y: 145 } });
  await expect(board.locator('[data-model="CDA440J"]')).toBeVisible();
  await expect(rcd).toHaveAttribute("aria-pressed", "false");
  await expect(manufacturer).toHaveValue("Hager");
  await expect(model).toHaveValue("CDA440J");
  await board.click({ position: { x: 185, y: 145 } });
  expect(await page.evaluate(() => window.__sb!.getState().history.present.devices[0].startModule)).toBe(0);
  await workspace.getByRole("textbox", { name: "Opis obwodu" }).fill("Piętro");
  await manufacturer.selectOption("Schneider Electric");
  await model.selectOption("A9Z21263");
  await expect(board.locator('[data-model="A9Z21263"]')).toBeVisible();
  await expect(board).toContainText("Schneider Electric A9Z21263 · RCD 2P 63A 30mA typ A");

  async function download(name: string) {
    const file = page.waitForEvent("download");
    await workspace.getByRole("button", { name, exact: true }).click();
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
