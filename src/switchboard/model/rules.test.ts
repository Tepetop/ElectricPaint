import { describe, expect, it } from "vitest";
import { createDevice, emptyProject } from "./catalog";
import {
  canPlace,
  circuitMap,
  devicesOutOfBounds,
  findFirstFreeSlot,
  placeWithNewWidth,
} from "./rules";

describe("switchboard rules", () => {
  it("odrzuca kolizje i akceptuje wolne sloty", () => {
    const project = emptyProject();
    project.modulesPerRow = 6;
    project.rows = 2;

    const a = createDevice("mcb", "1F", 0, 0, "a");
    expect(canPlace(project, a)).toBe(true);
    project.devices.push(a);

    const b = createDevice("mcb", "1F", 0, 0, "b");
    expect(canPlace(project, b)).toBe(false);

    const c = createDevice("rcd", "1F", 0, 0, "c");
    expect(canPlace(project, c)).toBe(false);

    const e = createDevice("rcd", "1F", 0, 1, "e");
    expect(canPlace(project, e)).toBe(true);
    project.devices.push(e);

    const slot = findFirstFreeSlot(project, 2);
    expect(slot).not.toBeNull();
    expect(slot!.row === 0 || slot!.row === 1).toBe(true);

    expect(placeWithNewWidth(project, a, 3)).toBeNull();

    const victims = devicesOutOfBounds(project, 2, 2);
    expect(victims.some((v) => v.id === "e")).toBe(true);

    const nums = circuitMap(project);
    expect(nums.get("a")).toBe(1);
    expect(nums.get("e")).toBe(2);

    const blank = createDevice("blank", "1F", 1, 0, "blank");
    project.devices.push(blank);
    expect(circuitMap(project).has("blank")).toBe(false);
  });
});
