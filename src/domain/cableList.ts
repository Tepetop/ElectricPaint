import { isCable, isSymbol, isText, type CableRoute, type OverlayElement, type Project } from "./types";

export type CableListRow = { name: string; color: string; symbols: string };

function hiddenLayerIds(project: Project): Set<string> {
  return new Set(project.layers.filter((layer) => !layer.visible).map((layer) => layer.id));
}

export function visiblePlanCables(project: Project): CableRoute[] {
  const hidden = hiddenLayerIds(project);
  return project.elements.filter((el): el is CableRoute => isCable(el) && !hidden.has(el.layerId) && el.visible !== false);
}

export function elementsForCablePlanPage(project: Project, cableId: string): OverlayElement[] {
  const hidden = hiddenLayerIds(project);
  const cables = visiblePlanCables(project);
  const cable = cables.find((item) => item.id === cableId);
  if (!cable) return [];

  const assignedToVisible = new Set<string>();
  for (const item of cables) {
    for (const id of item.symbolIds) assignedToVisible.add(id);
  }
  const ownIds = new Set(cable.symbolIds);
  const rest = project.elements.filter((el) => {
    if (hidden.has(el.layerId) || isCable(el)) return false;
    if (isText(el)) return true;
    if (!isSymbol(el)) return false;
    return ownIds.has(el.id) || !assignedToVisible.has(el.id);
  });
  return [cable, ...rest];
}

export function collectCableList(project: Project): CableListRow[] {
  const hidden = hiddenLayerIds(project);
  const rows: CableListRow[] = [];
  for (const el of visiblePlanCables(project)) {
    const labels: string[] = [];
    for (const id of el.symbolIds) {
      const item = project.elements.find((candidate) => candidate.id === id);
      if (!item || !isSymbol(item) || hidden.has(item.layerId)) continue;
      labels.push(item.label);
    }
    const symbols = labels.join(", ");
    rows.push({ name: el.name, color: el.color, symbols });
  }
  return rows;
}
