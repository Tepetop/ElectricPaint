import { describe, expect, it } from "vitest";
import { MCB_CURRENTS, RCD_CURRENTS } from "./catalog";
import { findModel, MODELS } from "./models";

const manufacturers = ["Hager", "Schneider Electric"] as const;
const curves = ["B", "C", "D"] as const;
const mcb1p = [2, 6, 10, 16, 20, 25] as const;
const mcb3p = [16, 20, 32, 40, 63] as const;

const rcboCurrents = [6, 10, 16, 20, 25, 32] as const;
const rcboCurves = ["B", "C"] as const;
const frPoles = [2, 3, 4] as const;
const frHagerCurrents = [40, 63, 80, 100, 125] as const;
const frSchneiderCurrents = [40, 63, 100, 125] as const;

const legacyIds = [
  "MBN110E", "MBN116E", "MCN116E", "MBN316E", "MCN316E",
  "CDA240J", "CDC240J", "CDA263J", "CDA440J",
  "A9F03110", "A9F03116", "A9F04116", "A9F03316",
  "A9Z21240", "A9Z21263", "A9Z21440",
  "ADA910D", "ADA916D", "A9D07610", "A9D07616",
  "SBN240", "SBN263", "SBN463",
  "A9S65240", "A9S65263", "A9S65440", "A9S65463",
];

function rcdModels(manufacturer: (typeof manufacturers)[number]) {
  return MODELS.filter((m) => m.manufacturer === manufacturer && m.specs.kind === "rcd");
}

function kindModels(manufacturer: (typeof manufacturers)[number], kind: "rcbo" | "switch") {
  return MODELS.filter((m) => m.manufacturer === manufacturer && m.specs.kind === kind);
}

describe("katalog MCB i RCD", () => {
  it("zachowuje dotychczasowe identyfikatory modeli", () => {
    for (const id of legacyIds) expect(findModel(id)?.specs.modelId).toBe(id);
  });

  it("ma pełną macierz MCB 1P i 3P dla obu producentów", () => {
    for (const manufacturer of manufacturers) {
      for (const curve of curves) {
        for (const currentA of mcb1p) {
          expect(MODELS.some((m) =>
            m.manufacturer === manufacturer && m.specs.kind === "mcb"
            && m.specs.poles === 1 && m.specs.curve === curve && m.specs.currentA === currentA,
          )).toBe(true);
        }
        for (const currentA of mcb3p) {
          expect(MODELS.some((m) =>
            m.manufacturer === manufacturer && m.specs.kind === "mcb"
            && m.specs.poles === 3 && m.specs.curve === curve && m.specs.currentA === currentA,
          )).toBe(true);
        }
      }
    }
    expect(findModel("MBN102E")?.specs).toMatchObject({ kind: "mcb", poles: 1, curve: "B", currentA: 2 });
    expect(findModel("NDN316")?.specs).toMatchObject({ kind: "mcb", poles: 3, curve: "D", currentA: 16 });
    expect(findModel("A9F05363")?.specs).toMatchObject({ kind: "mcb", poles: 3, curve: "D", currentA: 63 });
  });

  it("ma RCD 25 A, 300 mA i Schneider 4P 100 A, bez 32 A", () => {
    for (const manufacturer of manufacturers) {
      const models = rcdModels(manufacturer);
      expect(models.some((m) => m.specs.currentA === 32)).toBe(false);
      for (const poles of [2, 4] as const) {
        expect(models.some((m) =>
          m.specs.poles === poles && m.specs.currentA === 25
          && m.specs.sensitivityMa === 30 && m.specs.rcdType === "A",
        )).toBe(true);
      }
    }

    const hager = rcdModels("Hager");
    expect(hager.filter((m) => m.specs.sensitivityMa === 300).map((m) => [
      m.specs.poles, m.specs.currentA,
    ])).toEqual([[2, 25], [2, 40], [2, 63], [4, 25], [4, 40]]);
    expect(hager.some((m) => m.specs.currentA === 100)).toBe(false);

    const schneider = rcdModels("Schneider Electric");
    expect(schneider.filter((m) => m.specs.sensitivityMa === 300).map((m) => [
      m.specs.poles, m.specs.currentA,
    ])).toEqual([[2, 25], [2, 40], [2, 63], [4, 25], [4, 40], [4, 100]]);
    expect(findModel("A9Z21491")?.specs).toMatchObject({
      kind: "rcd", poles: 4, currentA: 100, sensitivityMa: 30, rcdType: "A",
    });
    expect(findModel("A9Z24491")?.specs).toMatchObject({
      kind: "rcd", poles: 4, currentA: 100, sensitivityMa: 300, rcdType: "A",
    });
    expect(findModel("CDC240J")?.specs.rcdType).toBe("AC");
  });

  it("udostępnia 2 A i 100 A przy ręcznej edycji", () => {
    expect(MCB_CURRENTS).toContain(2);
    expect(RCD_CURRENTS).toContain(100);
  });
});

describe("katalog RCBO i FR", () => {
  it("ma RCBO 2P B i C 6–32 A, 30 mA oraz 300 mA tam gdzie jest model", () => {
    for (const manufacturer of manufacturers) {
      const models = kindModels(manufacturer, "rcbo");
      expect(models.every((m) => m.specs.poles === 2 && m.specs.rcdType === "A")).toBe(true);
      expect(models.some((m) => m.specs.currentA === 13 || m.specs.currentA === 40)).toBe(false);
      for (const curve of rcboCurves) {
        for (const currentA of rcboCurrents) {
          expect(models.some((m) =>
            m.specs.curve === curve && m.specs.currentA === currentA && m.specs.sensitivityMa === 30,
          )).toBe(true);
        }
      }
    }

    const hager = kindModels("Hager", "rcbo");
    for (const curve of rcboCurves) {
      for (const currentA of rcboCurrents) {
        expect(hager.some((m) =>
          m.specs.curve === curve && m.specs.currentA === currentA && m.specs.sensitivityMa === 300,
        )).toBe(true);
      }
    }
    expect(findModel("ADA906D")?.specs).toMatchObject({
      kind: "rcbo", curve: "B", currentA: 6, sensitivityMa: 30,
    });
    expect(findModel("AFA982D")?.specs).toMatchObject({
      kind: "rcbo", curve: "C", currentA: 32, sensitivityMa: 300,
    });

    const schneider = kindModels("Schneider Electric", "rcbo");
    expect(schneider.some((m) => m.specs.curve === "B" && m.specs.sensitivityMa === 300)).toBe(false);
    for (const currentA of rcboCurrents) {
      expect(schneider.some((m) =>
        m.specs.curve === "C" && m.specs.currentA === currentA && m.specs.sensitivityMa === 300,
      )).toBe(true);
    }
    expect(findModel("A9D07632")?.specs).toMatchObject({
      kind: "rcbo", curve: "B", currentA: 32, sensitivityMa: 30,
    });
    expect(findModel("A9D47616")?.specs).toMatchObject({
      kind: "rcbo", curve: "C", currentA: 16, sensitivityMa: 300,
    });
  });

  it("ma FR 2P, 3P i 4P; Hager 40–125 A, Schneider bez 80 A", () => {
    for (const poles of frPoles) {
      for (const currentA of frHagerCurrents) {
        expect(kindModels("Hager", "switch").some((m) =>
          m.specs.poles === poles && m.specs.currentA === currentA && m.specs.widthModules === poles,
        )).toBe(true);
      }
      for (const currentA of frSchneiderCurrents) {
        expect(kindModels("Schneider Electric", "switch").some((m) =>
          m.specs.poles === poles && m.specs.currentA === currentA && m.specs.widthModules === poles,
        )).toBe(true);
      }
    }
    expect(kindModels("Schneider Electric", "switch").some((m) => m.specs.currentA === 80)).toBe(false);
    expect(findModel("SBN340")?.specs).toMatchObject({ kind: "switch", poles: 3, currentA: 40 });
    expect(findModel("SBN499")?.specs).toMatchObject({ kind: "switch", poles: 4, currentA: 125 });
    expect(findModel("A9S65391")?.specs).toMatchObject({ kind: "switch", poles: 3, currentA: 100 });
    expect(findModel("A9S65292")?.specs).toMatchObject({ kind: "switch", poles: 2, currentA: 125 });
  });
});

describe("katalog bloków rozdzielczych", () => {
  it("zachowuje dotychczasowe bloki Hager i Schneider", () => {
    expect(findModel("KJ125C")?.specs).toMatchObject({ kind: "dist_block", widthModules: 7, currentA: 125 });
    expect(findModel("LVS04045")?.specs).toMatchObject({ kind: "dist_block", widthModules: 6, currentA: 125 });
  });

  it("dodaje bloki PAWBOL, Phoenix Contact oraz kolejne Hager i Schneider", () => {
    expect(findModel("E.4150/N")).toMatchObject({
      manufacturer: "PAWBOL",
      specs: { kind: "dist_block", poles: 1, widthModules: 2, currentA: 160 },
    });
    expect(findModel("E.4150/Ż-Z")?.series).toBe("PE");
    expect(findModel("E.4090/SZ")?.specs.widthModules).toBe(5);
    expect(findModel("E.4096/80")?.specs).toMatchObject({ poles: 1, widthModules: 4, currentA: 80 });
    expect(findModel("PTFIX 10/6X4-NS35A BU")).toMatchObject({
      manufacturer: "Phoenix Contact",
      specs: { kind: "dist_block", poles: 1, widthModules: 2, currentA: 32 },
    });
    expect(findModel("PTFIX 10/12X4-NS35A BU")?.specs.widthModules).toBe(3);
    expect(findModel("PTFIX 6/18X2,5-NS35 GY")?.specs.currentA).toBe(24);
    expect(findModel("TB-EE-DB 125/2+6")?.specs).toMatchObject({ poles: 1, widthModules: 2, currentA: 125 });
    expect(findModel("KJ100A")?.specs).toMatchObject({ poles: 4, widthModules: 4, currentA: 100 });
    expect(findModel("KJ125B")?.specs.widthModules).toBe(10);
    expect(findModel("KJ160A")?.specs).toMatchObject({ poles: 4, widthModules: 9, currentA: 160 });
    expect(findModel("LVS04040")?.specs).toMatchObject({ poles: 4, widthModules: 4, currentA: 63 });
    expect(MODELS.filter((m) => m.specs.kind === "dist_block").map((m) => m.manufacturer))
      .toEqual(expect.arrayContaining(["Hager", "Schneider Electric", "PAWBOL", "Phoenix Contact"]));
  });
});
