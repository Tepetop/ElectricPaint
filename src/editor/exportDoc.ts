import Konva from "konva";
import { jsPDF } from "jspdf";
import { symbolByKind } from "../catalog/symbols";
import type { OverlayElement, Project } from "../domain/types";
import { isCable, isSymbol, isText } from "../domain/types";
import { SYMBOL_SIZE, cableDash, polylineToFlat, symbolLabelFontSize, symbolLabelPosition } from "../domain/geometry";
import { collectCableList, elementsForCablePlanPage, visiblePlanCables } from "../domain/cableList";
import { collectSymbolCounts, collectSymbolList } from "../domain/symbolList";
import { loadDataUrlImage, preloadSymbolImages, symbolImage } from "./images";
import regularFontUrl from "../assets/fonts/LiberationSans-Regular.ttf?url";
import boldFontUrl from "../assets/fonts/LiberationSans-Bold.ttf?url";

const PDF_FONT = "LiberationSans";

async function loadPdfFont(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Nie można wczytać czcionki PDF: ${url}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

let pdfFonts: Promise<[string, string]> | undefined;

async function registerPdfFonts(pdf: jsPDF) {
  pdfFonts ??= Promise.all([loadPdfFont(regularFontUrl), loadPdfFont(boldFontUrl)]);
  const [regular, bold] = await pdfFonts;
  pdf.addFileToVFS("LiberationSans-Regular.ttf", regular);
  pdf.addFileToVFS("LiberationSans-Bold.ttf", bold);
  pdf.addFont("LiberationSans-Regular.ttf", PDF_FONT, "normal");
  pdf.addFont("LiberationSans-Bold.ttf", PDF_FONT, "bold");
}

function visibleElements(project: Project): OverlayElement[] {
  const hidden = new Set(project.layers.filter((l) => !l.visible).map((l) => l.id));
  const visible = project.elements.filter((el) => !hidden.has(el.layerId) && (!isCable(el) || el.visible !== false));
  return [...visible.filter(isCable), ...visible.filter((el) => !isCable(el))];
}

export async function buildExportStage(
  project: Project,
  backgroundDataUrl: string | null,
  elements?: OverlayElement[],
): Promise<Konva.Stage> {
  await preloadSymbolImages();
  const container = document.createElement("div");
  const stage = new Konva.Stage({
    container,
    width: project.canvas.width,
    height: project.canvas.height,
  });
  const layer = new Konva.Layer();
  stage.add(layer);

  const bg = new Konva.Rect({
    x: 0,
    y: 0,
    width: project.canvas.width,
    height: project.canvas.height,
    fill: "#ffffff",
  });
  layer.add(bg);

  if (backgroundDataUrl) {
    const image = await loadDataUrlImage(backgroundDataUrl);
    layer.add(
      new Konva.Image({
        image,
        x: 0,
        y: 0,
        width: project.canvas.width,
        height: project.canvas.height,
      }),
    );
  }

  for (const el of elements ?? visibleElements(project)) {
    if (isCable(el)) {
      layer.add(
        new Konva.Line({
          points: polylineToFlat(el.points),
          stroke: el.color,
          strokeWidth: el.width,
          dash: cableDash(el.style),
          lineCap: "round",
          lineJoin: "round",
        }),
      );
    } else if (isSymbol(el)) {
      const image = symbolImage(el.kind);
      if (image) {
        layer.add(
          new Konva.Image({
            image,
            x: el.x,
            y: el.y,
            width: SYMBOL_SIZE,
            height: SYMBOL_SIZE,
            rotation: el.rotation,
            scaleX: el.scale,
            scaleY: el.scale,
          }),
        );
      }
      const labelPos = symbolLabelPosition(el);
      layer.add(
        new Konva.Text({
          x: labelPos.x,
          y: labelPos.y,
          text: el.label,
          fontSize: symbolLabelFontSize(el.scale, el.labelScale ?? 1),
          fill: "#111",
        }),
      );
    } else if (isText(el)) {
      layer.add(
        new Konva.Text({
          x: el.x,
          y: el.y,
          text: el.text,
          fontSize: el.fontSize,
          rotation: el.rotation,
          scaleX: el.scale,
          scaleY: el.scale,
          fill: "#111",
        }),
      );
    }
  }

  layer.draw();
  return stage;
}

export async function exportPngDataUrl(
  project: Project,
  backgroundDataUrl: string | null,
  pixelRatio = 2,
): Promise<string> {
  const stage = await buildExportStage(project, backgroundDataUrl);
  const url = stage.toDataURL({ pixelRatio, mimeType: "image/png" });
  stage.destroy();
  return url;
}

export async function exportPlanPdfBytes(
  project: Project,
  backgroundDataUrl: string | null,
): Promise<Uint8Array> {
  const url = await exportPngDataUrl(project, backgroundDataUrl, 2);
  const w = project.canvas.width;
  const h = project.canvas.height;
  const orientation = w >= h ? "landscape" : "portrait";
  const pdf = new jsPDF({ orientation, unit: "px", format: [w, h], hotfixes: ["px_scaling"] });
  pdf.addImage(url, "PNG", 0, 0, w, h);
  return new Uint8Array(pdf.output("arraybuffer"));
}

export async function exportDetailedCablePlansPdfBytes(
  project: Project,
  backgroundDataUrl: string | null,
): Promise<Uint8Array> {
  const cables = visiblePlanCables(project);
  if (cables.length === 0) return exportPlanPdfBytes(project, backgroundDataUrl);

  const w = project.canvas.width;
  const h = project.canvas.height;
  const orientation = w >= h ? "landscape" : "portrait";
  const pdf = new jsPDF({ orientation, unit: "px", format: [w, h], hotfixes: ["px_scaling"] });
  for (let index = 0; index < cables.length; index++) {
    const stage = await buildExportStage(project, backgroundDataUrl, elementsForCablePlanPage(project, cables[index].id));
    const url = stage.toDataURL({ pixelRatio: 2, mimeType: "image/png" });
    stage.destroy();
    if (index > 0) pdf.addPage([w, h], orientation);
    pdf.addImage(url, "PNG", 0, 0, w, h);
  }
  return new Uint8Array(pdf.output("arraybuffer"));
}

export async function exportDescriptionPdfBytes(project: Project): Promise<Uint8Array> {
  const pdf = new jsPDF({ orientation: "portrait", unit: "px", format: "a4", hotfixes: ["px_scaling"] });
  await registerPdfFonts(pdf);
  addSymbolListPages(pdf, project, false);
  addSymbolCountPages(pdf, project, true);
  addCableListPages(pdf, project, true);
  return new Uint8Array(pdf.output("arraybuffer"));
}

export async function exportPdfPairBytes(
  project: Project,
  backgroundDataUrl: string | null,
): Promise<{ planBytes: Uint8Array; descriptionBytes: Uint8Array }> {
  const [planBytes, descriptionBytes] = await Promise.all([
    exportPlanPdfBytes(project, backgroundDataUrl),
    exportDescriptionPdfBytes(project),
  ]);
  return { planBytes, descriptionBytes };
}

export function elementLabel(el: OverlayElement): string {
  if (isSymbol(el)) {
    return `${el.label} (${symbolByKind(el.kind)?.name ?? el.kind})`;
  }
  if (isCable(el)) return el.name;
  return el.text;
}

function addSymbolListPages(pdf: jsPDF, project: Project, startOnNewPage: boolean) {
  const rows = collectSymbolList(project);
  addTablePages(pdf, {
    title: "Lista symboli",
    headings: ["Oznaczenie", "Typ", "Grupy", "Opis"],
    widths: (tableWidth) => [82, 188, 72, tableWidth - 342],
    empty: "Brak symboli na widocznych warstwach.",
    rows: rows.map((row) => [row.label || "-", row.typeName || "-", row.groups || "-", row.description || "-"]),
    startOnNewPage,
  });
}

function addSymbolCountPages(pdf: jsPDF, project: Project, startOnNewPage: boolean) {
  const rows = collectSymbolCounts(project);
  addTablePages(pdf, {
    title: "Zestawienie symboli",
    headings: ["Typ", "Ilość"],
    widths: (tableWidth) => [tableWidth - 80, 80],
    empty: "Brak symboli na widocznych warstwach.",
    rows: rows.map((row) => [row.typeName || "-", String(row.count)]),
    startOnNewPage,
  });
}

function addCableListPages(pdf: jsPDF, project: Project, startOnNewPage: boolean) {
  const rows = collectCableList(project);
  addTablePages(pdf, {
    title: "Lista przewodów",
    headings: ["Nazwa", "Kolor", "Podłączone symbole"],
    widths: (tableWidth) => [168, 120, tableWidth - 288],
    empty: "Brak przewodów na widocznych warstwach.",
    rows: rows.map((row) => [row.name || "-", row.color || "-", row.symbols || "-"]),
    colorColumn: 1,
    startOnNewPage,
  });
}

function cableColorRgb(color: string): [number, number, number] {
  const match = /^#([0-9a-fA-F]{6})$/.exec(color);
  if (!match) return [0, 0, 0];
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function addTablePages(
  pdf: jsPDF,
  table: {
    title: string;
    headings: string[];
    widths: (tableWidth: number) => number[];
    empty: string;
    rows: string[][];
    colorColumn?: number;
    startOnNewPage: boolean;
  },
) {
  if (table.startOnNewPage) pdf.addPage("a4", "portrait");
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 36;
  const tableWidth = pageW - margin * 2;
  const widths = table.widths(tableWidth);
  const starts: number[] = [];
  let cursor = margin;
  for (const width of widths) {
    starts.push(cursor);
    cursor += width;
  }
  const padding = 7;
  const lineHeight = 12;
  const headerHeight = 27;
  const bottom = pageH - margin;
  const colorInset = 16;

  const drawGrid = (top: number, height: number) => {
    pdf.setDrawColor(185, 196, 207);
    pdf.setLineWidth(0.5);
    pdf.rect(margin, top, tableWidth, height);
    for (let column = 1; column < starts.length; column++) {
      pdf.line(starts[column], top, starts[column], top + height);
    }
  };

  const drawHeader = () => {
    pdf.setFont(PDF_FONT, "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(25, 39, 52);
    pdf.text(table.title, margin, 52);
    const top = 69;
    pdf.setFillColor(42, 59, 75);
    pdf.rect(margin, top, tableWidth, headerHeight, "F");
    drawGrid(top, headerHeight);
    pdf.setFontSize(9);
    pdf.setTextColor(255, 255, 255);
    table.headings.forEach((heading, column) => {
      pdf.text(heading, starts[column] + padding, top + 18);
    });
    pdf.setFont(PDF_FONT, "normal");
    pdf.setTextColor(25, 39, 52);
    return top + headerHeight;
  };

  let y = drawHeader();
  if (table.rows.length === 0) {
    pdf.setFontSize(9);
    pdf.text(table.empty, margin + padding, y + 17);
    drawGrid(y, 28);
    return;
  }
  pdf.setFontSize(9);
  table.rows.forEach((row, rowIndex) => {
    const lines = row.map((value, column) => {
      const inset = column === table.colorColumn ? colorInset : 0;
      return pdf.splitTextToSize(value, widths[column] - padding * 2 - inset) as string[];
    });
    const lineCount = Math.max(...lines.map((cell) => cell.length));
    let firstLine = 0;
    while (firstLine < lineCount) {
      const remaining = lineCount - firstLine;
      const fullHeight = Math.max(27, remaining * lineHeight + 12);
      if (y + fullHeight > bottom && y > 96) {
        pdf.addPage("a4", "portrait");
        y = drawHeader();
        pdf.setFontSize(9);
      }
      const availableLines = Math.max(1, Math.floor((bottom - y - 12) / lineHeight));
      const count = Math.min(remaining, availableLines);
      const height = Math.max(27, count * lineHeight + 12);
      if (rowIndex % 2 === 1) {
        pdf.setFillColor(246, 248, 250);
        pdf.rect(margin, y, tableWidth, height, "F");
      }
      drawGrid(y, height);
      lines.forEach((cell, column) => {
        const slice = cell.slice(firstLine, firstLine + count);
        const inset = column === table.colorColumn ? colorInset : 0;
        if (column === table.colorColumn && slice.length > 0) {
          const [r, g, b] = cableColorRgb(row[column]);
          pdf.setFillColor(r, g, b);
          pdf.rect(starts[column] + padding, y + 8, 10, 10, "F");
        }
        slice.forEach((line, index) => {
          pdf.text(line, starts[column] + padding + inset, y + 16 + index * lineHeight);
        });
      });
      y += height;
      firstLine += count;
    }
  });
}
