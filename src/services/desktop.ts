export function isTauri(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function downloadBytes(filename: string, bytes: Uint8Array, mime: string) {
  const blob = new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function resolvePdfPairPaths(selectedPath: string): { planPath: string; descriptionPath: string } {
  const stem = selectedPath.replace(/\.pdf$/i, "").replace(/([^\\/]+)-(?:rzut|opis)$/i, "$1");
  return { planPath: `${stem}-rzut.pdf`, descriptionPath: `${stem}-opis.pdf` };
}

export async function savePdfFileWithDialog(suggestedName: string, bytes: Uint8Array): Promise<void> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const path = await save({
      defaultPath: suggestedName,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!path) return;
    await writeFile(path, bytes);
    return;
  }
  downloadBytes(suggestedName, bytes, "application/pdf");
}

export async function savePdfPairWithDialog(
  baseName: string,
  planBytes: Uint8Array,
  descriptionBytes: Uint8Array,
): Promise<void> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const selected = await save({
      defaultPath: `${baseName}-rzut.pdf`,
      filters: [{ name: "PDF", extensions: ["pdf"] }],
    });
    if (!selected) return;
    const { planPath, descriptionPath } = resolvePdfPairPaths(selected);
    await writeFile(planPath, planBytes);
    await writeFile(descriptionPath, descriptionBytes);
    return;
  }
  downloadBytes(`${baseName}-rzut.pdf`, planBytes, "application/pdf");
  downloadBytes(`${baseName}-opis.pdf`, descriptionBytes, "application/pdf");
}

export async function saveBytesWithDialog(
  suggestedName: string,
  bytes: Uint8Array,
  filters: { name: string; extensions: string[] }[],
): Promise<string | null> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const { writeFile } = await import("@tauri-apps/plugin-fs");
    const path = await save({ defaultPath: suggestedName, filters });
    if (!path) return null;
    await writeFile(path, bytes);
    return path;
  }
  downloadBytes(suggestedName, bytes, "application/octet-stream");
  return suggestedName;
}

export async function readBytesFromPath(path: string): Promise<Uint8Array> {
  const { readFile } = await import("@tauri-apps/plugin-fs");
  return await readFile(path);
}

export async function pickOpenPath(): Promise<string | null> {
  return pickOpenFileWithFilters([
    {
      name: "ElectricPaint i rzuty",
      extensions: ["epaint", "pdf", "png", "jpg", "jpeg", "webp", "dxf"],
    },
  ]);
}

export async function pickOpenFileWithFilters(
  filters: { name: string; extensions: string[] }[],
): Promise<string | null> {
  if (!isTauri()) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const selected = await open({ multiple: false, filters });
  return typeof selected === "string" ? selected : null;
}
