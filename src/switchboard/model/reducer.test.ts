import { describe, expect, it } from "vitest";
import { createDevice, emptyProject } from "./catalog";
import { MODELS } from "./models";
import { createInitialState, reduceHistory } from "./reducer";
import { validateProject } from "./storage";

describe("switchboard reducer", () => {
  it("dodaje, duplikuje i cofa aparat", () => {
    let state = createInitialState(emptyProject());
    state = reduceHistory(state, {
      type: "ADD_DEVICE",
      kind: "mcb",
      row: 0,
      startModule: 0,
    }).state;
    expect(state.present.devices).toHaveLength(1);
    const id = state.present.devices[0]!.id;

    state = reduceHistory(state, { type: "DUPLICATE_DEVICE", id }).state;
    expect(state.present.devices).toHaveLength(2);

    state = reduceHistory(state, { type: "UNDO" }).state;
    expect(state.present.devices).toHaveLength(1);

    state = reduceHistory(state, { type: "REDO" }).state;
    expect(state.present.devices).toHaveLength(2);
  });

  it("blokuje zmniejszenie obudowy bez potwierdzenia", () => {
    const project = emptyProject();
    project.devices.push(createDevice("mcb", "1F", 0, 10, "edge"));
    const state = createInitialState(project);
    const result = reduceHistory(state, {
      type: "REQUEST_RESIZE",
      rows: 4,
      modulesPerRow: 8,
    });
    expect(result.resizeBlock?.victims.map((v) => v.id)).toEqual(["edge"]);
    expect(result.state.present.modulesPerRow).toBe(12);

    const confirmed = reduceHistory(state, {
      type: "REQUEST_RESIZE",
      rows: 4,
      modulesPerRow: 8,
      confirmDrop: true,
    });
    expect(confirmed.state.present.modulesPerRow).toBe(8);
    expect(confirmed.state.present.devices).toHaveLength(0);
  });

  it("waliduje projekt JSON", () => {
    const project = emptyProject("Test");
    project.devices.push(createDevice("mcb", "1F", 0, 0, "q1"));
    expect(validateProject(JSON.parse(JSON.stringify(project))).name).toBe("Test");
    expect(() => validateProject({ schemaVersion: 2 })).toThrow(/schemaVersion/);
  });

  it("wstawia każdy model z parametrami katalogowymi i odtwarza go z JSON", () => {
    const ids = MODELS.map(({ specs }) => specs.modelId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const { specs } of MODELS) {
      const { present } = reduceHistory(createInitialState(), {
        type: "ADD_DEVICE", kind: specs.kind, modelId: specs.modelId, row: 0, startModule: 0,
      }).state;
      expect(validateProject(JSON.parse(JSON.stringify(present))).devices[0]).toMatchObject(specs);
    }
  });

  it("zmienia model i szerokość w jednym kroku historii, zachowując opis", () => {
    const device = { ...createDevice("rcd", "1F", 0, 10, "q1"), label: "Kuchnia", symbolTag: "Q1" };
    const initial = createInitialState({ ...emptyProject(), devices: [device] });
    const next = reduceHistory(initial, {
      type: "UPDATE_DEVICE", id: "q1", patch: { modelId: "A9Z21440" },
    }).state;
    expect(next.present.devices[0]).toMatchObject({
      modelId: "A9Z21440", poles: 4, widthModules: 4, startModule: 8, label: "Kuchnia", symbolTag: "Q1",
    });
    expect(reduceHistory(next, { type: "UNDO" }).state.present).toEqual(initial.present);
    const copy = reduceHistory(next, { type: "DUPLICATE_DEVICE", id: "q1" }).state;
    expect(copy.present.devices[1].modelId).toBe("A9Z21440");
  });

  it("nie zmienia modelu przy kolizji ani nie podpisuje zmienionych parametrów marką", () => {
    const device = createDevice("rcd", "1F", 0, 0, "q1", "CDA240J");
    const project = { ...emptyProject(), devices: [device, createDevice("mcb", "1F", 0, 2, "q2")] };
    const state = createInitialState(project);
    const update = (patch: Partial<typeof device>) =>
      reduceHistory(state, { type: "UPDATE_DEVICE", id: "q1", patch }).state;
    expect(update({ modelId: "CDA440J" })).toBe(state);
    expect(update({ modelId: "MBN116E" })).toBe(state);
    expect(update({ currentA: 25 }).present.devices[0].modelId).toBeUndefined();
    for (const patch of [{ modelId: "unknown" }, { currentA: 25 }]) {
      expect(validateProject({ ...project, devices: [{ ...device, ...patch }] }).devices[0].modelId).toBeUndefined();
    }
  });
});
