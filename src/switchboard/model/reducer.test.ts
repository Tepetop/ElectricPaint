import { describe, expect, it } from "vitest";
import { createDevice, emptyProject } from "./catalog";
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
});
