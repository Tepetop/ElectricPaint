import {
  downloadBytes,
  isTauri,
  pickOpenFileWithFilters,
  readBytesFromPath,
  saveBytesWithDialog,
} from "../../services/desktop";
import { renderPngBytes, renderSvgBytes } from "../board/exportImage";
import { sanitizeFilename, validateProject } from "../model/storage";
import type { BoardProject } from "../model/types";
import {
  getBoardState,
  loadBoardProject,
  markBoardSaved,
  newBoardProject,
} from "../state/boardStore";

function projectBytes(project: BoardProject): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(project, null, 2));
}

export async function saveBoardProject(saveAs: boolean): Promise<void> {
  const { history, filePath } = getBoardState();
  const project = history.present;
  const packed = projectBytes(project);
  const suggested = `${sanitizeFilename(project.name || "rozdzielnica")}.json`;

  if (!saveAs && filePath && isTauri() && /[\\/]/.test(filePath)) {
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    await writeFile(filePath, packed);
    markBoardSaved(filePath);
    return;
  }

  const path = await saveBytesWithDialog(suggested, packed, [
    { name: "JSON", extensions: ["json"] },
  ]);
  if (path) markBoardSaved(path);
}

export async function openBoardProjectFile(file?: File): Promise<void> {
  if (file) {
    const text = await file.text();
    const project = validateProject(JSON.parse(text));
    loadBoardProject(project, file.name);
    return;
  }

  if (isTauri()) {
    const path = await pickOpenFileWithFilters([{ name: "JSON", extensions: ["json"] }]);
    if (!path) return;
    const bytes = await readBytesFromPath(path);
    const text = new TextDecoder().decode(bytes);
    const project = validateProject(JSON.parse(text));
    loadBoardProject(project, path);
    return;
  }

  throw new Error("W przeglądarce wybierz plik przez input");
}

export async function exportBoardSvg(): Promise<void> {
  const { history, exportTheme } = getBoardState();
  const name = `${sanitizeFilename(history.present.name)}.svg`;
  const bytes = await renderSvgBytes(history.present, exportTheme);
  await saveBytesWithDialog(name, bytes, [{ name: "SVG", extensions: ["svg"] }]);
}

export async function exportBoardPng(): Promise<void> {
  const { history, exportTheme } = getBoardState();
  const name = `${sanitizeFilename(history.present.name)}.png`;
  const bytes = await renderPngBytes(history.present, exportTheme);
  await saveBytesWithDialog(name, bytes, [{ name: "PNG", extensions: ["png"] }]);
}

export function createNewBoardProject(): void {
  newBoardProject();
}

/** Browser fallback when dialog download is used without Tauri. */
export function downloadBoardJson(project: BoardProject): void {
  downloadBytes(
    `${sanitizeFilename(project.name || "rozdzielnica")}.json`,
    projectBytes(project),
    "application/json",
  );
}
