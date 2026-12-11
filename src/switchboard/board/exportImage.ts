import { createElement } from "react";
import { createRoot } from "react-dom/client";
import type { BoardProject, ExportTheme } from "../model/types";
import { BoardScene } from "./BoardScene";
import { PX_PER_MM, computeLayout } from "./geometry";
import { themeByName } from "./theme";

async function mountExportSvg(
  project: BoardProject,
  themeName: ExportTheme,
): Promise<{ svg: SVGSVGElement; cleanup: () => void }> {
  const host = document.createElement("div");
  host.style.position = "fixed";
  host.style.left = "-10000px";
  host.style.top = "0";
  document.body.appendChild(host);

  const root = createRoot(host);
  root.render(
    createElement(BoardScene, {
      project,
      theme: themeByName(themeName === "dark" ? "dark" : "print"),
      selectedId: null,
      ghost: null,
      interactive: false,
    }),
  );

  // ponytail: ceiling = two rAF; upgrade to flushSync if export races
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  const svg = host.querySelector("svg.board-svg") as SVGSVGElement | null;
  if (!svg) {
    root.unmount();
    host.remove();
    throw new Error("Nie udało się zbudować SVG do eksportu");
  }

  return {
    svg,
    cleanup: () => {
      root.unmount();
      host.remove();
    },
  };
}

function encoder(): TextEncoder {
  return new TextEncoder();
}

export async function renderSvgBytes(
  project: BoardProject,
  theme: ExportTheme = "print",
): Promise<Uint8Array> {
  const { svg, cleanup } = await mountExportSvg(project, theme);
  try {
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${clone.outerHTML}`;
    return encoder().encode(xml);
  } finally {
    cleanup();
  }
}

export async function renderPngBytes(
  project: BoardProject,
  theme: ExportTheme = "print",
  scale = 3,
): Promise<Uint8Array> {
  const { svg, cleanup } = await mountExportSvg(project, theme);
  try {
    const layout = computeLayout(project);
    const w = layout.totalWidthMm * PX_PER_MM * scale;
    const h = layout.totalHeightMm * PX_PER_MM * scale;

    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    clone.setAttribute("width", String(w));
    clone.setAttribute("height", String(h));

    const xml = new XMLSerializer().serializeToString(clone);
    const url = URL.createObjectURL(
      new Blob([xml], { type: "image/svg+xml;charset=utf-8" }),
    );

    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Błąd rasteryzacji SVG"));
        img.src = url;
      });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(w);
      canvas.height = Math.ceil(h);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Brak kontekstu canvas");
      ctx.fillStyle = theme === "dark" ? "#0f1419" : "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      const pngBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
          "image/png",
        );
      });
      return new Uint8Array(await pngBlob.arrayBuffer());
    } finally {
      URL.revokeObjectURL(url);
    }
  } finally {
    cleanup();
  }
}
