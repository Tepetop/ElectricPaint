import { SYMBOL_CATALOG, symbolByKind } from "../catalog/symbols";
import { isSymbol, type Project, type SymbolElement, type SymbolKind } from "./types";

export type SymbolListRow = {
  label: string;
  typeName: string;
  groups: string;
  description: string;
};

export type SymbolCountRow = {
  typeName: string;
  count: number;
};

function visibleSymbols(project: Project) {
  const hidden = new Set(project.layers.filter((layer) => !layer.visible).map((layer) => layer.id));
  return project.elements.filter((el): el is SymbolElement => isSymbol(el) && !hidden.has(el.layerId));
}

export function collectSymbolList(project: Project): SymbolListRow[] {
  const rows: SymbolListRow[] = [];
  for (const el of visibleSymbols(project)) {
    const groups = project.groups
      .filter((group) => group.switchIds.includes(el.id) || group.luminaireIds.includes(el.id))
      .map((group) => group.designation)
      .filter((name) => name.trim().length > 0)
      .join(", ");
    rows.push({
      label: el.label,
      typeName: symbolByKind(el.kind)?.name ?? el.kind,
      groups,
      description: el.description ?? "",
    });
  }
  return rows;
}

export function collectSymbolCounts(project: Project): SymbolCountRow[] {
  const counts = new Map<SymbolKind, number>();
  for (const el of visibleSymbols(project)) {
    counts.set(el.kind, (counts.get(el.kind) ?? 0) + 1);
  }
  const rows: SymbolCountRow[] = [];
  for (const def of SYMBOL_CATALOG) {
    const count = counts.get(def.kind);
    if (!count) continue;
    rows.push({ typeName: def.name, count });
    counts.delete(def.kind);
  }
  for (const [kind, count] of counts) {
    rows.push({ typeName: kind, count });
  }
  return rows;
}
