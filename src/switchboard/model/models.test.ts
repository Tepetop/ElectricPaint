import { describe, expect, it } from "vitest";
import { MCB_CURRENTS, RCD_CURRENTS } from "./catalog";
import { checkModel, findModel, MODELS, type Manufacturer } from "./models";
import type { DeviceKind } from "./types";

const fullRangeBrands: Manufacturer[] = [
  "ABB",
  "Eaton",
  "ETI",
  "Hager",
  "Legrand",
  "Schneider Electric",
];

const allBrands: Manufacturer[] = [
  ...fullRangeBrands,
  "PAWBOL",
  "Phoenix Contact",
];

const curves = ["B", "C", "D"] as const;
const mcb1p = [2, 6, 10, 16, 20, 25] as const;
const mcb3p = [16, 20, 32, 40, 63] as const;

const legacyIds = [
  "MBN110E", "MBN116E", "MCN116E", "MBN316E", "MCN316E",
  "CDA240J", "CDC240J", "CDA263J", "CDA440J",
  "A9F03110", "A9F03116", "A9F04116", "A9F03316",
  "A9Z21240", "A9Z21263", "A9Z21440",
  "ADA910D", "ADA916D", "A9D07610", "A9D07616",
  "SBN240", "SBN263", "SBN463",
  "A9S65240", "A9S65263", "A9S65440", "A9S65463",
  "KJ125C", "LVS04045", "E.4150/N", "PTFIX 10/6X4-NS35A BU",
];

function byBrandAndKind(manufacturer: Manufacturer, kind: DeviceKind) {
  return MODELS.filter((m) => m.manufacturer === manufacturer && m.specs.kind === kind);
}

describe("integralność i kompatybilność katalogu", () => {
  it("zachowuje wszystkie dotychczasowe identyfikatory modeli bez duplikatów", () => {
    const ids = MODELS.map((m) => m.specs.modelId);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of legacyIds) {
      expect(findModel(id)?.specs.modelId).toBe(id);
    }
  });

  it("utrzymuje wsteczną kompatybilność checkModel dla zapisanych projektów bez breakingCapacityKa", () => {
    const legacyDevice = {
      id: "d1",
      kind: "mcb" as const,
      modelId: "MBN116E",
      row: 0,
      startModule: 0,
      widthModules: 1,
      poles: 1 as const,
      curve: "B" as const,
      currentA: 16,
      label: "Gniazda",
    };
    expect(checkModel(legacyDevice).modelId).toBe("MBN116E");
    expect(checkModel({ ...legacyDevice, currentA: 20 }).modelId).toBeUndefined();
  });

  it("pokrywa wszystkich 8 producentów i wszystkie 11 kategorii aparatów", () => {
    const manufacturers = new Set(MODELS.map((m) => m.manufacturer));
    for (const brand of allBrands) expect(manufacturers.has(brand)).toBe(true);

    const realKinds: DeviceKind[] = [
      "mcb",
      "rcd",
      "rcbo",
      "switch",
      "fuse_switch",
      "contactor",
      "phase_light",
      "spd",
      "energy_meter",
      "din_socket",
      "dist_block",
    ];
    for (const kind of realKinds) {
      expect(MODELS.some((m) => m.specs.kind === kind)).toBe(true);
    }
    for (const brand of fullRangeBrands) {
      for (const kind of realKinds) {
        expect(byBrandAndKind(brand, kind).length).toBeGreaterThan(0);
      }
    }
  });
});

describe("katalog MCB i RCD", () => {
  it("ma pełną macierz MCB 1P, 2P, 3P, 4P z charakterystykami B, C i D", () => {
    for (const manufacturer of ["Hager", "Schneider Electric", "Eaton", "ABB", "ETI"] as const) {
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
      expect(byBrandAndKind(manufacturer, "mcb").some((m) => m.specs.poles === 2)).toBe(true);
      expect(byBrandAndKind(manufacturer, "mcb").some((m) => m.specs.poles === 4)).toBe(true);
    }
    expect(findModel("MBN102E")?.specs).toMatchObject({ kind: "mcb", poles: 1, curve: "B", currentA: 2 });
    expect(findModel("NDN316")?.specs).toMatchObject({ kind: "mcb", poles: 3, curve: "D", currentA: 16, breakingCapacityKa: 10 });
    expect(findModel("A9F05363")?.specs).toMatchObject({ kind: "mcb", poles: 3, curve: "D", currentA: 63 });
    expect(findModel("PL6-B16/1")?.specs).toMatchObject({ kind: "mcb", poles: 1, curve: "B", currentA: 16 });
    expect(findModel("403357")).toMatchObject({ manufacturer: "Legrand", specs: { kind: "mcb", poles: 1, curve: "B", currentA: 16 } });
    expect(findModel("S201-B16")).toMatchObject({ manufacturer: "ABB", specs: { kind: "mcb", poles: 1, curve: "B", currentA: 16 } });
    expect(findModel("ETIMAT 6 3p C25")).toMatchObject({ manufacturer: "ETI", specs: { kind: "mcb", poles: 3, curve: "C", currentA: 25 } });
  });

  it("ma RCD typ AC, A, F i B oraz czułości 30/100/300 mA bez 32 A", () => {
    for (const manufacturer of fullRangeBrands) {
      const models = byBrandAndKind(manufacturer, "rcd");
      expect(models.some((m) => m.specs.currentA === 32)).toBe(false);
      expect(models.some((m) => m.specs.rcdType === "A" && m.specs.poles === 4 && m.specs.currentA === 63)).toBe(true);
      expect(models.some((m) => m.specs.rcdType === "AC")).toBe(true);
      expect(models.some((m) => m.specs.rcdType === "B")).toBe(true);
    }

    expect(findModel("CDA463J")?.specs).toMatchObject({ kind: "rcd", poles: 4, currentA: 63, sensitivityMa: 30, rcdType: "A" });
    expect(findModel("CDF640D")?.specs).toMatchObject({ kind: "rcd", poles: 4, currentA: 40, rcdType: "F" });
    expect(findModel("CDB440D")?.specs).toMatchObject({ kind: "rcd", poles: 4, currentA: 40, rcdType: "B" });
    expect(findModel("A9Z21491")?.specs).toMatchObject({ kind: "rcd", poles: 4, currentA: 100, sensitivityMa: 30, rcdType: "A" });
    expect(findModel("A9Z61440")?.specs).toMatchObject({ kind: "rcd", poles: 4, currentA: 40, rcdType: "B" });
    expect(findModel("PF6-40/4/003-A")?.manufacturer).toBe("Eaton");
    expect(findModel("F204 F-40/0.03")?.manufacturer).toBe("ABB");
    expect(findModel("EFI-P4 B 40/0.03")?.manufacturer).toBe("ETI");
    expect(findModel("411708")?.manufacturer).toBe("Legrand");
  });

  it("udostępnia 2 A i 100 A przy ręcznej edycji", () => {
    expect(MCB_CURRENTS).toContain(2);
    expect(RCD_CURRENTS).toContain(100);
  });
});

describe("katalog RCBO, FR, SPD i nowych kategorii", () => {
  it("zawiera RCBO 2M, kompaktowe 1M oraz trójfazowe 4P", () => {
    expect(findModel("ADA906D")?.specs).toMatchObject({ kind: "rcbo", curve: "B", currentA: 6, sensitivityMa: 30, widthModules: 2 });
    expect(findModel("AFA982D")?.specs).toMatchObject({ kind: "rcbo", curve: "C", currentA: 32, sensitivityMa: 300 });
    expect(findModel("ADM416C")?.specs).toMatchObject({ kind: "rcbo", poles: 4, widthModules: 4, currentA: 16 });
    expect(findModel("A9D31816")?.specs).toMatchObject({ kind: "rcbo", poles: 2, widthModules: 1, curve: "B", currentA: 16 });
    expect(findModel("DS301C B16 A30")?.specs).toMatchObject({ kind: "rcbo", poles: 2, widthModules: 1 });
    expect(findModel("DS203NC B16 A30")?.specs).toMatchObject({ kind: "rcbo", poles: 4, widthModules: 4 });
    expect(findModel("KZS-1M A B16/0.03")?.specs).toMatchObject({ kind: "rcbo", poles: 2, widthModules: 1 });
    expect(findModel("FRBm6-B16/3N/003-A")?.specs).toMatchObject({ kind: "rcbo", poles: 4, widthModules: 4 });
  });

  it("zawiera ograniczniki przepięć T1+T2, T2 i T3", () => {
    expect(findModel("SPA401")?.specs).toMatchObject({ kind: "spd", spdClass: "T1+T2", poles: 4 });
    expect(findModel("A9L16632")?.specs).toMatchObject({ kind: "spd", spdClass: "T1+T2", poles: 2 });
    expect(findModel("A9L08500")?.specs).toMatchObject({ kind: "spd", spdClass: "T3" });
    expect(findModel("SPBT12-280/3+NPE")?.specs).toMatchObject({ kind: "spd", spdClass: "T1+T2" });
    expect(findModel("SPDT3-280/2")?.specs).toMatchObject({ kind: "spd", spdClass: "T3" });
    expect(findModel("OVR T1+2 3N 12.5-275s P QS")?.specs).toMatchObject({ kind: "spd", spdClass: "T1+T2" });
    expect(findModel("ETITEC EM T12 300/12,5 3+1")?.specs).toMatchObject({ kind: "spd", spdClass: "T1+T2" });
    expect(findModel("FLT-SEC-T1+T2-3S-350/25-FM")?.manufacturer).toBe("Phoenix Contact");
    expect(findModel("PLT-SEC-T3-230-FM-UT")?.specs).toMatchObject({ kind: "spd", spdClass: "T3" });
  });

  it("zawiera rozłączniki bezpiecznikowe, styczniki, liczniki energii i gniazda DIN", () => {
    expect(findModel("LSN503")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "10x38", currentA: 32 });
    expect(findModel("L73M")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "D02", currentA: 63 });
    expect(findModel("A9N15656")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "10x38" });
    expect(findModel("Z-SLS/CB/3")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "D02" });
    expect(findModel("E 93/32")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "10x38" });
    expect(findModel("VLD02 3p")?.specs).toMatchObject({ kind: "fuse_switch", poles: 3, fuseSize: "D02" });

    expect(findModel("ESC425")?.specs).toMatchObject({ kind: "contactor", currentA: 25, contactConfig: "4Z", coilVoltage: "230V AC" });
    expect(findModel("A9C20834")?.specs).toMatchObject({ kind: "contactor", currentA: 25, contactConfig: "4Z" });
    expect(findModel("ESB25-40N-06")?.specs).toMatchObject({ kind: "contactor", currentA: 25, contactConfig: "4Z" });

    expect(findModel("ECR380D")?.specs).toMatchObject({ kind: "energy_meter", meterPhases: "3F", currentA: 80 });
    expect(findModel("A9MEM3150")?.specs).toMatchObject({ kind: "energy_meter", meterPhases: "3F", currentA: 63 });
    expect(findModel("B23 112-100")?.specs).toMatchObject({ kind: "energy_meter", meterPhases: "3F", currentA: 65 });
    expect(findModel("412082")?.specs).toMatchObject({ kind: "energy_meter", meterPhases: "1F", currentA: 63 });

    expect(findModel("SN216")?.specs).toMatchObject({ kind: "din_socket", socketType: "E", widthModules: 3, currentA: 16 });
    expect(findModel("A9A15306")?.specs).toMatchObject({ kind: "din_socket", socketType: "E", widthModules: 3 });
    expect(findModel("004280")?.specs).toMatchObject({ kind: "din_socket", socketType: "E", widthModules: 3 });
    expect(findModel("EO-F/UT")?.specs).toMatchObject({ kind: "din_socket", socketType: "F", widthModules: 3 });
  });

  it("zachowuje i rozszerza bloki rozdzielcze u wszystkich producentów", () => {
    expect(findModel("KJ125C")?.specs).toMatchObject({ kind: "dist_block", widthModules: 7, currentA: 125 });
    expect(findModel("LVS04045")?.specs).toMatchObject({ kind: "dist_block", widthModules: 6, currentA: 125 });
    expect(findModel("E.4150/N")?.manufacturer).toBe("PAWBOL");
    expect(findModel("PTFIX 10/6X4-NS35A BU")?.manufacturer).toBe("Phoenix Contact");
    expect(findModel("DBL125")?.manufacturer).toBe("ABB");
    expect(findModel("BPZ-KB-6/160")?.manufacturer).toBe("Eaton");
    expect(findModel("EDB-411")?.manufacturer).toBe("ETI");
    expect(findModel("004884")?.manufacturer).toBe("Legrand");
    expect(MODELS.filter((m) => m.specs.kind === "dist_block").map((m) => m.manufacturer))
      .toEqual(expect.arrayContaining(allBrands));
  });
});
