import { describe, expect, it } from "vitest";
import { collectCableList, elementsForCablePlanPage, visiblePlanCables } from "./cableList";
import { addCable, addSymbol, addText } from "./commands";
import { createEmptyProject } from "./project";
import { isCable, isSymbol, isText } from "./types";

describe("collectCableList", () => {
  it("zbiera widoczny przewód z nazwą, kolorem i podłączonymi symbolami", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = addSymbol(project, { kind: "luminaire", layerId, x: 10, y: 0 });
    const switchId = project.elements[0].id;
    const lightId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Oświetlenie salon",
      color: "#1d4ed8",
      symbolIds: [switchId, lightId],
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 20, y: 0 }],
      name: "Drugi",
      color: "#111827",
      symbolIds: [lightId],
    });

    expect(collectCableList(project)).toEqual([
      { name: "Oświetlenie salon", color: "#1d4ed8", symbols: "L1, O1" },
      { name: "Drugi", color: "#111827", symbols: "O1" },
    ]);
  });

  it("pomija przewód z visible: false", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Schowany",
      color: "#000000",
      visible: false,
    });

    expect(collectCableList(project)).toEqual([]);
  });

  it("pomija przewód na ukrytej warstwie", () => {
    let project = createEmptyProject();
    project = {
      ...project,
      layers: [...project.layers, { id: "hidden", name: "Ukryta", visible: false, locked: false }],
    };
    project = addCable(project, {
      layerId: "hidden",
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Na ukrytej",
      color: "#000000",
    });

    expect(collectCableList(project)).toEqual([]);
  });

  it("pomija symbol z ukrytej warstwy w kolumnie symboli", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = {
      ...project,
      layers: [...project.layers, { id: "hidden", name: "Ukryta", visible: false, locked: false }],
    };
    project = addSymbol(project, { kind: "luminaire", layerId: "hidden", x: 10, y: 0 });
    const switchId = project.elements[0].id;
    const hiddenId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Trasa",
      color: "#ff0000",
      symbolIds: [switchId, hiddenId, "brak"],
    });

    expect(collectCableList(project)).toEqual([{ name: "Trasa", color: "#ff0000", symbols: "L1" }]);
  });
});

describe("visiblePlanCables", () => {
  it("zwraca widoczne przewody w kolejności project.elements", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Pierwszy",
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 10 }, { x: 10, y: 10 }],
      name: "Drugi",
    });

    expect(visiblePlanCables(project).map((cable) => cable.name)).toEqual(["Pierwszy", "Drugi"]);
  });

  it("pomija przewód z visible: false i przewód na ukrytej warstwie", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Widoczny",
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 10 }, { x: 10, y: 10 }],
      name: "Schowany",
      visible: false,
    });
    project = {
      ...project,
      layers: [...project.layers, { id: "hidden", name: "Ukryta", visible: false, locked: false }],
    };
    project = addCable(project, {
      layerId: "hidden",
      points: [{ x: 0, y: 20 }, { x: 10, y: 20 }],
      name: "Na ukrytej",
    });

    expect(visiblePlanCables(project).map((cable) => cable.name)).toEqual(["Widoczny"]);
  });

  it("przy zerze przewodów zwraca pustą listę", () => {
    expect(visiblePlanCables(createEmptyProject())).toEqual([]);
  });
});

describe("elementsForCablePlanPage", () => {
  function twoCableProject() {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = addSymbol(project, { kind: "luminaire", layerId, x: 10, y: 0 });
    project = addSymbol(project, { kind: "socket-single", layerId, x: 20, y: 0 });
    const switchId = project.elements[0].id;
    const lightId = project.elements[1].id;
    const socketId = project.elements[2].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Oświetlenie",
      symbolIds: [switchId, lightId],
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 20 }, { x: 20, y: 20 }],
      name: "Gniazda",
      symbolIds: [socketId],
    });
    return { project, switchId, lightId, socketId, lightingId: project.elements[3].id, socketsCableId: project.elements[4].id };
  }

  it("na stronie przewodu zostawia ten przewód i jego symbole, chowa drugi przewód i jego symbole", () => {
    const { project, switchId, lightId, socketId, lightingId, socketsCableId } = twoCableProject();

    expect(elementsForCablePlanPage(project, lightingId).map((el) => el.id)).toEqual([lightingId, switchId, lightId]);
    expect(elementsForCablePlanPage(project, socketsCableId).map((el) => el.id)).toEqual([socketsCableId, socketId]);
  });

  it("symbol wspólny zostaje na stronie każdego z tych przewodów", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "luminaire", layerId, x: 10, y: 0 });
    const lightId = project.elements[0].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "A",
      symbolIds: [lightId],
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 20 }, { x: 10, y: 20 }],
      name: "B",
      symbolIds: [lightId],
    });
    const firstId = project.elements[1].id;
    const secondId = project.elements[2].id;

    expect(elementsForCablePlanPage(project, firstId).map((el) => el.id)).toEqual([firstId, lightId]);
    expect(elementsForCablePlanPage(project, secondId).map((el) => el.id)).toEqual([secondId, lightId]);
  });

  it("symbol bez przypisania i tekst zostają na każdej stronie przewodu", () => {
    const { project, switchId, lightId, socketId, lightingId, socketsCableId } = twoCableProject();
    const layerId = project.layers[0].id;
    let next = addSymbol(project, { kind: "bell", layerId, x: 30, y: 0 });
    const bellId = next.elements[next.elements.length - 1]!.id;
    next = addText(next, { layerId, x: 40, y: 40, text: "Uwaga" });
    const textId = next.elements[next.elements.length - 1]!.id;

    expect(elementsForCablePlanPage(next, lightingId).map((el) => el.id)).toEqual([
      lightingId, switchId, lightId, bellId, textId,
    ]);
    expect(elementsForCablePlanPage(next, socketsCableId).map((el) => el.id)).toEqual([
      socketsCableId, socketId, bellId, textId,
    ]);
  });

  it("przewód bez symboli dostaje stronę z nieprzypisanymi symbolami i tekstem", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    const switchId = project.elements[0].id;
    project = addText(project, { layerId, x: 8, y: 8, text: "Opis" });
    const textId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Pusty",
    });
    const cableId = project.elements[2].id;

    expect(elementsForCablePlanPage(project, cableId).map((el) => el.id)).toEqual([cableId, switchId, textId]);
  });

  it("schowany przewód nie jest stroną, a jego wyłączny symbol liczy się jako bez przypisania", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = addSymbol(project, { kind: "socket-single", layerId, x: 20, y: 0 });
    const switchId = project.elements[0].id;
    const socketId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Widoczny",
      symbolIds: [switchId],
    });
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 20 }, { x: 20, y: 20 }],
      name: "Schowany",
      visible: false,
      symbolIds: [socketId],
    });
    const visibleId = project.elements[2].id;

    expect(visiblePlanCables(project).map((cable) => cable.id)).toEqual([visibleId]);
    expect(elementsForCablePlanPage(project, visibleId).map((el) => el.id)).toEqual([visibleId, switchId, socketId]);
  });

  it("przewód na ukrytej warstwie nie jest stroną, a jego wyłączny symbol zostaje na widocznym przewodzie", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = addSymbol(project, { kind: "socket-single", layerId, x: 20, y: 0 });
    const switchId = project.elements[0].id;
    const socketId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Widoczny",
      symbolIds: [switchId],
    });
    project = {
      ...project,
      layers: [...project.layers, { id: "hidden", name: "Ukryta", visible: false, locked: false }],
    };
    project = addCable(project, {
      layerId: "hidden",
      points: [{ x: 0, y: 20 }, { x: 20, y: 20 }],
      name: "Na ukrytej",
      symbolIds: [socketId],
    });
    const visibleId = project.elements[2].id;

    expect(visiblePlanCables(project).map((cable) => cable.id)).toEqual([visibleId]);
    expect(elementsForCablePlanPage(project, visibleId).map((el) => el.id)).toEqual([visibleId, switchId, socketId]);
  });

  it("nie rysuje symbolu z ukrytej warstwy, nawet gdy jest w symbolIds", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    project = {
      ...project,
      layers: [...project.layers, { id: "hidden", name: "Ukryta", visible: false, locked: false }],
    };
    project = addSymbol(project, { kind: "luminaire", layerId: "hidden", x: 10, y: 0 });
    const switchId = project.elements[0].id;
    const hiddenId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Trasa",
      symbolIds: [switchId, hiddenId],
    });
    const cableId = project.elements[2].id;

    expect(elementsForCablePlanPage(project, cableId).map((el) => el.id)).toEqual([cableId, switchId]);
  });

  it("kolejność rysowania: przewód przed symbolami i tekstem", () => {
    let project = createEmptyProject();
    const layerId = project.layers[0].id;
    project = addText(project, { layerId, x: 1, y: 1, text: "Najpierw tekst w projekcie" });
    project = addSymbol(project, { kind: "switch-single", layerId, x: 0, y: 0 });
    const textId = project.elements[0].id;
    const switchId = project.elements[1].id;
    project = addCable(project, {
      layerId,
      points: [{ x: 0, y: 0 }, { x: 10, y: 0 }],
      name: "Trasa",
      symbolIds: [switchId],
    });
    const cableId = project.elements[2].id;
    const page = elementsForCablePlanPage(project, cableId);

    expect(page[0] && isCable(page[0]) && page[0].id).toBe(cableId);
    expect(page.slice(1).every((el) => isSymbol(el) || isText(el))).toBe(true);
    expect(page.map((el) => el.id)).toEqual([cableId, textId, switchId]);
  });
});
